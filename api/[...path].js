process.env.VERCEL = "1";
const { default: app } = await import("../server/src/index.js");

export default function handler(req, res) {
  return app(req, res);
}
