import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import flowbiteReact from "flowbite-react/plugin/vite";
import { VitePWA } from "vite-plugin-pwa";
import fs from "fs";
import path from "path";
import zlib from "zlib";

// Custom helper plugin to ensure crisp PWA binary icons exist during Vite build
function pwaIconGeneratorPlugin() {
  return {
    name: "pwa-icon-generator",
    buildStart() {
      try {
        const iconsDir = path.resolve("public/icons");
        if (!fs.existsSync(iconsDir)) {
          fs.mkdirSync(iconsDir, { recursive: true });
        }

        function createPng(width: number, height: number, rgbaBuffer: Buffer) {
          const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
          function crc32(buf: Buffer) {
            let table: number[] = [];
            for (let i = 0; i < 256; i++) {
              let c = i;
              for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
              }
              table[i] = c;
            }
            let crc = -1;
            for (let i = 0; i < buf.length; i++) {
              crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
            }
            return (crc ^ (-1)) >>> 0;
          }
          function chunk(type: string, data: Buffer) {
            const len = Buffer.alloc(4);
            len.writeUInt32BE(data.length, 0);
            const typeBuf = Buffer.from(type, "ascii");
            const crcBuf = Buffer.alloc(4);
            crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
            return Buffer.concat([len, typeBuf, data, crcBuf]);
          }
          const ihdrData = Buffer.alloc(13);
          ihdrData.writeUInt32BE(width, 0);
          ihdrData.writeUInt32BE(height, 4);
          ihdrData[8] = 8;
          ihdrData[9] = 6;
          const ihdr = chunk("IHDR", ihdrData);
          const scanlines = Buffer.alloc(height * (width * 4 + 1));
          for (let y = 0; y < height; y++) {
            const scanlineOffset = y * (width * 4 + 1);
            scanlines[scanlineOffset] = 0;
            rgbaBuffer.copy(scanlines, scanlineOffset + 1, y * width * 4, (y + 1) * width * 4);
          }
          const idat = chunk("IDAT", zlib.deflateSync(scanlines));
          const iend = chunk("IEND", Buffer.alloc(0));
          return Buffer.concat([signature, ihdr, idat, iend]);
        }

        function renderIcon(size: number, isMaskable = false) {
          const buf = Buffer.alloc(size * size * 4);
          const cx = size / 2;
          const cy = size / 2;
          const cornerRadius = isMaskable ? 0 : size * 0.22;
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              const idx = (y * size + x) * 4;
              let inside = true;
              if (!isMaskable) {
                const dx = Math.abs(x - cx) - (cx - cornerRadius);
                const dy = Math.abs(y - cy) - (cy - cornerRadius);
                if (dx > 0 && dy > 0) {
                  inside = Math.sqrt(dx * dx + dy * dy) <= cornerRadius;
                }
              }
              if (!inside) {
                buf[idx] = 0; buf[idx + 1] = 0; buf[idx + 2] = 0; buf[idx + 3] = 0;
                continue;
              }
              const gradFactor = (x + y) / (size * 2);
              let r = Math.round(15 * (1 - gradFactor) + 4 * gradFactor);
              let g = Math.round(23 * (1 - gradFactor) + 47 * gradFactor);
              let b = Math.round(42 * (1 - gradFactor) + 46 * gradFactor);
              let a = 255;
              const nx = (x - cx) / (size * 0.5);
              const ny = (y - cy) / (size * 0.5);
              const bookCurve = 0.35 - Math.abs(nx) * 0.15;
              const isBook = ny >= -0.1 && ny <= bookCurve && Math.abs(nx) <= 0.65;
              if (isBook) {
                const tealFactor = (nx + 0.65) / 1.3;
                r = Math.round(45 * (1 - tealFactor) + 13 * tealFactor);
                g = Math.round(212 * (1 - tealFactor) + 184 * tealFactor);
                b = Math.round(191 * (1 - tealFactor) + 166 * tealFactor);
              }
              const isCrossHoriz = ny >= -0.26 && ny <= -0.14 && Math.abs(nx) <= 0.28;
              const isCrossVert = Math.abs(nx) <= 0.07 && ny >= -0.42 && ny <= 0.02;
              if (isCrossHoriz || isCrossVert) {
                r = 255; g = 255; b = 255;
              }
              const pulseY = 0.18;
              let pulseDist = Math.abs(ny - pulseY);
              if (nx >= -0.2 && nx <= -0.05) {
                pulseDist = Math.min(pulseDist, Math.abs(ny - (pulseY - (nx + 0.125) * 1.5)));
              } else if (nx >= -0.05 && nx <= 0.1) {
                pulseDist = Math.min(pulseDist, Math.abs(ny - (pulseY + (nx - 0.025) * 1.8)));
              } else if (nx >= 0.1 && nx <= 0.25) {
                pulseDist = Math.min(pulseDist, Math.abs(ny - (pulseY - (nx - 0.175) * 1.5)));
              }
              if (pulseDist < 0.028 && Math.abs(nx) <= 0.55) {
                r = 255; g = 255; b = 255;
              }
              buf[idx] = r; buf[idx + 1] = g; buf[idx + 2] = b; buf[idx + 3] = a;
            }
          }
          return buf;
        }

        const icon192Path = path.join(iconsDir, "pwa-192x192.png");
        if (!fs.existsSync(icon192Path)) {
          const pwa192 = createPng(192, 192, renderIcon(192, false));
          fs.writeFileSync(icon192Path, pwa192);
          fs.writeFileSync(path.join(iconsDir, "icon-192x192.png"), pwa192);
        }

        const icon512Path = path.join(iconsDir, "pwa-512x512.png");
        if (!fs.existsSync(icon512Path)) {
          const pwa512 = createPng(512, 512, renderIcon(512, false));
          fs.writeFileSync(icon512Path, pwa512);
          fs.writeFileSync(path.join(iconsDir, "icon-512x512.png"), pwa512);
        }

        const maskablePath = path.join(iconsDir, "maskable-icon-512x512.png");
        if (!fs.existsSync(maskablePath)) {
          const maskable512 = createPng(512, 512, renderIcon(512, true));
          fs.writeFileSync(maskablePath, maskable512);
        }

        const applePath = path.resolve("public/apple-touch-icon.png");
        if (!fs.existsSync(applePath)) {
          const appleIcon = createPng(180, 180, renderIcon(180, false));
          fs.writeFileSync(applePath, appleIcon);
          fs.writeFileSync(path.join(iconsDir, "apple-touch-icon.png"), appleIcon);
        }
      } catch (err) {
        console.warn("PWA icon generation warning:", err);
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    flowbiteReact(),
    pwaIconGeneratorPlugin(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "favicon.ico",
        "favicon.svg",
        "apple-touch-icon.png",
        "icons/*.svg",
        "icons/*.png",
      ],
      manifest: {
        name: "Nursing Archive",
        short_name: "Nursing Archive",
        description: "Semester-wise Nursing Curriculum, Lecture Notes, Clinical Materials & Academic PDFs Archive",
        theme_color: "#0d9488",
        background_color: "#090d16",
        display: "standalone",
        orientation: "portrait-primary",
        scope: "/",
        start_url: "/",
        categories: ["education", "medical", "books"],
        icons: [
          {
            src: "/icons/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
          {
            src: "/icons/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icons/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icons/maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        shortcuts: [
          {
            name: "Student Archive",
            short_name: "Archive",
            description: "Browse Nursing Notes",
            url: "/",
            icons: [{ src: "/icons/icon.svg", sizes: "any" }],
          },
          {
            name: "Admin Portal",
            short_name: "Admin",
            description: "Manage Curriculum Documents",
            url: "/admin",
            icons: [{ src: "/icons/icon.svg", sizes: "any" }],
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2}"],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "gstatic-fonts-cache",
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/api\/.*/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "api-cache",
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 5,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
});
