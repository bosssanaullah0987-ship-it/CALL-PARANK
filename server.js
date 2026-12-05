const express = require("express");
const twilio = require("twilio");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
require("dotenv").config();

const app = express();

app.use(helmet());
app.use(express.json());
app.use(express.static("public"));

const {
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_PHONE_NUMBER,
  APP_API_KEY
} = process.env;

if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN ||
    !TWILIO_PHONE_NUMBER || !APP_API_KEY) {
  throw new Error("Missing environment variables");
}

const client = twilio(
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN
);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3
});

app.get("/health", (req, res) => {
  res.json({ status: "online" });
});

app.post("/make-call", limiter, async (req, res) => {
  try {
    if (req.get("x-app-key") !== APP_API_KEY) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized"
      });
    }

    const { toNumber, consent } = req.body;

    if (consent !== true) {
      return res.status(400).json({
        success: false,
        error: "Recipient consent required"
      });
    }

    if (
      typeof toNumber !== "string" ||
      !/^\+8801[3-9]\d{8}$/.test(toNumber)
    ) {
      return res.status(400).json({
        success: false,
        error: "Invalid Bangladesh number"
      });
    }

    const voice = new twilio.twiml.VoiceResponse();

    voice.say(
      { language: "en-US" },
      "This is an agreed test call."
    );

    const call = await client.calls.create({
      to: toNumber,
      from: TWILIO_PHONE_NUMBER,
      twiml: voice.toString()
    });

    res.json({
      success: true,
      callSid: call.sid,
      status: call.status
    });

  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      success: false,
      error: "Call request failed"
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("PRANK CALL PRO server running on " + PORT);
});
