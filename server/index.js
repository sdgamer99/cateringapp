import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import sgMail from "@sendgrid/mail";
import { z } from "zod";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

// __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(helmet());
app.use(express.json({ limit: "200kb" }));

// In production (single-app), frontend served from same server.
// Keep CORS for local dev (client separate).
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
app.use(
  cors({
    origin: CLIENT_ORIGIN,
    methods: ["GET", "POST"]
  })
);

const PORT = Number(process.env.PORT || 8080);

// ----- Menu (server truth) -----
const MENU = [
  { id: "biryani_chicken", name: "Chicken Biryani Tray", price: 55.0 },
  { id: "biryani_veg", name: "Veg Biryani Tray", price: 45.0 },
  { id: "butter_chicken", name: "Butter Chicken Tray", price: 60.0 },
  { id: "paneer_tikka", name: "Paneer Tikka Tray", price: 50.0 },
  { id: "naan_pack", name: "Naan Pack (10)", price: 12.0 },
  { id: "gulab_jamun", name: "Gulab Jamun (20 pcs)", price: 18.0 }
];
const menuById = new Map(MENU.map((m) => [m.id, m]));

// ----- Validation -----
const OrderSchema = z.object({
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  email: z.string().email().max(120),
  phone: z.string().min(7).max(30),
  homeAddress: z.string().min(5).max(300),
  deliveryAddress: z.string().min(5).max(300),
  notes: z.string().max(1000).optional().default(""),
  items: z.array(z.object({ id: z.string(), qty: z.number().int().min(1).max(200) })).min(1),
  clientTotal: z.number().optional()
});

function computeTotal(items) {
  let total = 0;
  const normalized = items.map((it) => {
    const m = menuById.get(it.id);
    if (!m) throw new Error(`Invalid menu item: ${it.id}`);
    const lineTotal = m.price * it.qty;
    total += lineTotal;
    return { ...m, qty: it.qty, lineTotal };
  });
  return { total: Number(total.toFixed(2)), normalized };
}

// ----- API -----
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/menu", (_req, res) => res.json({ menu: MENU }));

app.post("/api/orders", async (req, res) => {
  try {
    const order = OrderSchema.parse(req.body);
    const { total, normalized } = computeTotal(order.items);

    const apiKey = process.env.SENDGRID_API_KEY;
    const restaurantEmail = process.env.RESTAURANT_EMAIL;
    const senderEmail = process.env.SENDER_EMAIL;

    if (!apiKey || !restaurantEmail || !senderEmail) {
      return res.status(500).json({ error: "Email service not configured on server." });
    }

    sgMail.setApiKey(apiKey);

    const lines = normalized
      .map((it) => `- ${it.name} | $${it.price.toFixed(2)} x ${it.qty} = $${it.lineTotal.toFixed(2)}`)
      .join("\n");

    const text = `
NEW CATERING ORDER

Name: ${order.firstName} ${order.lastName}
Email: ${order.email}
Phone: ${order.phone}

Home Address:
${order.homeAddress}

Delivery Address:
${order.deliveryAddress}

Items:
${lines}

TOTAL: $${total.toFixed(2)}

Notes:
${order.notes || "(none)"}
`.trim();

    await sgMail.send({
      to: restaurantEmail,
      from: senderEmail,
      subject: `New Catering Order - $${total.toFixed(2)}`,
      text
    });

    return res.status(201).json({ ok: true, total });
  } catch (err) {
    const statusCode = err?.code || err?.response?.statusCode;
    if (statusCode) {
      console.error("SendGrid error status:", statusCode);
      if (err?.response?.body) console.error("SendGrid body:", err.response.body);
    }

    if (err?.name === "ZodError") {
      return res.status(400).json({ error: "Invalid input", details: err.errors });
    }

    return res.status(500).json({
      error: statusCode === 401
        ? "Email service authentication failed (server). Check SENDGRID_API_KEY and verified sender."
        : "Unable to process order at this time."
    });
  }
});

// ----- Serve built React app (after `npm run build` in server) -----
// Our build step copies client/dist into server/public
const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));

// SPA fallback: any non-API route -> index.html
app.get(/^\/(?!api\/).*/, (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => console.log(`✅ Server listening on port ${PORT}`));
