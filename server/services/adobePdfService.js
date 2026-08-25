import axios from "axios";

let cachedToken = null;
let tokenExpiresAt = 0;

/**
 * Checks whether Adobe PDF Services credentials are provided in the environment.
 */
export function isAdobeConfigured() {
  const clientId = (process.env.ADOBE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.ADOBE_CLIENT_SECRET || "").trim();
  return !!(clientId && clientSecret);
}

/**
 * Obtains an OAuth Access Token from Adobe PDF Services API.
 */
async function getAdobeAccessToken() {
  const clientId = (process.env.ADOBE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.ADOBE_CLIENT_SECRET || "").trim();

  if (!clientId || !clientSecret) {
    throw new Error(
      "Adobe PDF Services credentials missing. Please set ADOBE_CLIENT_ID and ADOBE_CLIENT_SECRET in your environment variables."
    );
  }

  // Return cached token if valid (with 5-minute buffer)
  if (cachedToken && Date.now() < tokenExpiresAt - 300000) {
    return { accessToken: cachedToken, clientId };
  }

  try {
    const params = new URLSearchParams();
    params.append("client_id", clientId);
    params.append("client_secret", clientSecret);

    const res = await axios.post("https://pdf-services-ue1.adobe.io/token", params.toString(), {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      timeout: 15000,
    });

    if (!res.data?.access_token) {
      throw new Error("No access_token returned by Adobe PDF Services API");
    }

    cachedToken = res.data.access_token;
    tokenExpiresAt = Date.now() + (res.data.expires_in || 86400) * 1000;

    return { accessToken: cachedToken, clientId };
  } catch (err) {
    console.error("Adobe OAuth token fetch error:", err.response?.data || err.message);
    throw new Error(`Adobe Authentication failed: ${err.response?.data?.error_description || err.message}`);
  }
}

/**
 * Converts a Word document (.docx / .doc) buffer into a PDF buffer using Adobe PDF Services REST API.
 * @param {Buffer} fileBuffer - The binary buffer of the DOCX/DOC file.
 * @param {string} mimeType - The MIME type (e.g. application/vnd.openxmlformats-officedocument.wordprocessingml.document)
 * @returns {Promise<Buffer>} - Returns the converted PDF file buffer.
 */
export async function convertDocxToPdf(fileBuffer, mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
  const { accessToken, clientId } = await getAdobeAccessToken();

  const authHeaders = {
    "X-API-Key": clientId,
    Authorization: `Bearer ${accessToken}`,
  };

  const uploadMediaType = mimeType.includes("openxmlformats") || mimeType.includes("docx")
    ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    : "application/msword";

  // Step 1: Request an upload asset URI
  const assetRes = await axios.post(
    "https://pdf-services-ue1.adobe.io/assets",
    { mediaType: uploadMediaType },
    {
      headers: {
        ...authHeaders,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );

  const { assetID, uploadUri } = assetRes.data;
  if (!assetID || !uploadUri) {
    throw new Error("Failed to obtain Adobe asset upload URI");
  }

  // Step 2: Upload the DOCX/DOC file buffer to Adobe's asset URI
  await axios.put(uploadUri, fileBuffer, {
    headers: {
      "Content-Type": uploadMediaType,
    },
    timeout: 30000,
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  // Step 3: Create PDF conversion job
  const jobRes = await axios.post(
    "https://pdf-services-ue1.adobe.io/operation/createpdf",
    { assetID },
    {
      headers: {
        ...authHeaders,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );

  const statusUrl = jobRes.headers["location"];
  if (!statusUrl) {
    throw new Error("Adobe PDF Services did not return a job location status URL");
  }

  // Step 4: Poll job status until complete (timeout after 60s)
  const maxAttempts = 30;
  let downloadUri = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1500));

    const pollRes = await axios.get(statusUrl, {
      headers: authHeaders,
      timeout: 10000,
    });

    const status = pollRes.data?.status;

    if (status === "done") {
      downloadUri = pollRes.data.asset?.downloadUri;
      break;
    } else if (status === "failed") {
      console.error("Adobe CreatePDF job failed:", pollRes.data);
      throw new Error(`Adobe PDF conversion failed: ${pollRes.data?.error?.message || "Unknown error"}`);
    } else if (status === "in progress") {
      continue;
    }
  }

  if (!downloadUri) {
    throw new Error("Adobe PDF conversion timed out after 45 seconds");
  }

  // Step 5: Download the converted PDF buffer
  const pdfRes = await axios.get(downloadUri, {
    responseType: "arraybuffer",
    timeout: 30000,
  });

  return Buffer.from(pdfRes.data);
}
