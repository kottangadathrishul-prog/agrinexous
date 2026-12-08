# Agrinexous

**Agrinexous** is an agricultural marketplace, GPS land-survey, seasonal crop management, and daily average price intelligence web app for **Farmers (Sellers)** and **Buyers**.

## Features
- **Farmer (Seller) Portal**:
  - Register/Login with Name, Email, Phone Number, **Phone OTP**, Place (`Nation`, `State`, `District`, `Taluk`, `Pincode`), and mandatory **Farmer Confirmation** option.
  - **Multi-Column Farmer Dashboard**: Structured columns to review farm profile & surveyed plots, cultivated crops & seasonal tasks, live buyer daily average prices, and sell requests / WhatsApp, SMS & Email alerts.
  - **Google Maps / Satellite Land Survey**: Access live GPS location, draw farm plot boundaries, calculate Acres/Hectares/Perimeter, and save surveys.
  - **Seasonal Crop Management**: Add crops (`Robusta Coffee`, `Arabica Coffee`, `Arecanut (Addike)`, `Black Pepper`, `Paddy (Rice)`, `Cardamom`, `Coconut`, `Ginger`, `Turmeric`, `Banana`, `Maize`, `Ragi`, `Cashew`, `Vanilla`, etc.), view seasonal recommendations (`Kharif`, `Rabi`, `Zaid`, `Perennial`), and check off seasonal maintenance tasks.
  - **Direct Buyer Contact & Sell Requests**: Contact registered buyers via Phone, WhatsApp, Email, or in-app Sell Crop Requests.
- **Buyer Portal**:
  - Register/Login with Phone OTP, **Shop Name**, **Manual Address / Current Location**, and **Buyer Options**.
  - List and update daily crop asking prices by **Season** across competing buyers.
  - Every price entry/update recalculates the crop's **Daily Average Price** (tracking `previousAverage` vs `currentAverage` and `↑/↓` change) and triggers farmer alerts.

## Quick Start
```bash
npm install
npm run dev
```
- Frontend runs at `http://localhost:5173`
- Backend API runs at `http://localhost:4000`

## Developer API Configuration (`.env`)
API keys are configured **only by the developer/operator** via `.env` (copy `.env.example` to `.env`), never exposed to end users:

1. **Gmail (Email Price Alerts)**:
   - Set `GMAIL_USER` (your Gmail address) and `GMAIL_APP_PASSWORD` (16-char Google App Password).
2. **Phone Number SMS & OTP (Twilio)**:
   - Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_SMS_FROM`.
3. **WhatsApp Alerts (Twilio WhatsApp or Meta Cloud API)**:
   - **Twilio**: Set `WHATSAPP_PROVIDER=twilio` and `TWILIO_WHATSAPP_FROM=whatsapp:+14155238886`.
   - **Meta Cloud API**: Set `WHATSAPP_PROVIDER=meta`, `META_WHATSAPP_PHONE_ID`, and `META_WHATSAPP_TOKEN`.
4. **Google Maps (Optional)**:
   - Set `VITE_GOOGLE_MAPS_API_KEY`.

> Without external API keys in `.env`, Agrinexous runs in built-in **Simulator Mode** so OTP codes and WhatsApp/SMS/Email alerts work locally out of the box.
