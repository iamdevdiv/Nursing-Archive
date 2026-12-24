import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error(
    "JWT_SECRET is not set. Add it to the environment before starting the server."
  );
}

// A direct link (a document download or view) is a plain browser navigation and
// cannot carry an Authorization header, so it is allowed to send the token as
// ?token=... instead. Anything that can use fetch/axios should keep using the header.
const tokenFromRequest = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.split(" ")[1];
  }
  if (typeof req.query.token === "string" && req.query.token) {
    return req.query.token;
  }
  return null;
};

export const requireAdmin = (req, res, next) => {
  try {
    const token = tokenFromRequest(req);
    if (!token) {
      return res
        .status(401)
        .json({ success: false, message: "Authorization token missing" });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    if (decoded.role !== "admin") {
      return res
        .status(403)
        .json({ success: false, message: "Admin access required" });
    }

    req.admin = decoded;
    next();
  } catch (error) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
};

export const requireStudentOrAdmin = (req, res, next) => {
  try {
    const token = tokenFromRequest(req);
    if (!token) {
      return res
        .status(401)
        .json({ success: false, message: "Access key or login required" });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    if (
      decoded.role !== "admin" &&
      decoded.role !== "student" &&
      decoded.role !== "universal"
    ) {
      return res
        .status(403)
        .json({ success: false, message: "Unauthorized access" });
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res
      .status(401)
      .json({ success: false, message: "Session expired or invalid token" });
  }
};
