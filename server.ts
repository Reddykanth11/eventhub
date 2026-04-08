import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resend = new Resend(process.env.RESEND_API_KEY);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for sending quote emails
  app.post("/api/send-quote-email", async (req, res) => {
    const { vendorEmail, vendorName, clientName, clientEmail, clientPhone, message } = req.body;

    if (!process.env.RESEND_API_KEY) {
      console.warn("RESEND_API_KEY is missing. Email not sent.");
      return res.status(200).json({ success: true, message: "Email simulation (API Key missing)" });
    }

    try {
      // Ensure vendorEmail is a string and not empty
      if (!vendorEmail || typeof vendorEmail !== 'string') {
        throw new Error("Invalid vendor email address");
      }

      const { data, error } = await resend.emails.send({
        from: "EventSpotlight <onboarding@resend.dev>",
        to: vendorEmail, // Resend SDK handles both string and array
        subject: `New Quote Request from ${clientName}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
            <h2 style="color: #FF2D55;">New Quote Request!</h2>
            <p>Hi <strong>${vendorName}</strong>,</p>
            <p>You have received a new quote request through EventSpotlight.</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
            <h3 style="color: #333;">Client Details:</h3>
            <p><strong>Name:</strong> ${clientName}</p>
            <p><strong>Email:</strong> ${clientEmail}</p>
            <p><strong>Phone:</strong> ${clientPhone}</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
            <h3 style="color: #333;">Message:</h3>
            <p style="background: #f9f9f9; padding: 15px; border-radius: 5px; line-height: 1.6;">${message}</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
            <p style="font-size: 12px; color: #999;">This is an automated message from EventSpotlight. Please reply directly to the client at ${clientEmail}.</p>
          </div>
        `,
      });

      if (error) {
        console.error("Resend error details:", JSON.stringify(error, null, 2));
        
        // Handle common Resend validation errors
        if (error.name === 'validation_error') {
          return res.status(400).json({ 
            success: false, 
            error: "Resend Validation Error: If you are using a trial account, you can only send emails to your own verified email address. Please verify your domain in the Resend dashboard to send to other vendors.",
            details: error
          });
        }

        return res.status(400).json({ success: false, error: error.message || "Email delivery failed", details: error });
      }

      res.status(200).json({ success: true, data });
    } catch (err: any) {
      console.error("Server error sending email:", err);
      res.status(500).json({ success: false, error: err.message || "Internal server error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
