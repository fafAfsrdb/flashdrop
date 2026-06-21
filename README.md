# FlashDrop

Peer-to-peer file transfer over WebRTC. No server storage, no uploads. Files transfer directly between devices.

## Architecture

```
鈹屸攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?      Socket.IO Signaling       鈹屸攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?鈹?  Browser A         鈹?鈼勨攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈻?鈹?  Browser B         鈹?鈹? (Next.js App)      鈹?      WebRTC DataChannel        鈹? (Next.js App)      鈹?鈹?                    鈹?鈼勨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨晲鈺愨柡 鈹?                    鈹?鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?                                 鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?          鈹?                                                        鈹?          鈹?             鈹屸攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?               鈹?          鈹?             鈹?  Signal Server         鈹?               鈹?          鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈻? (Express + Socket.IO)  鈼勨攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?                         鈹? Peer registration      鈹?                         鈹? Code generation        鈹?                         鈹? Signaling relay        鈹?                         鈹斺攢鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹?                                Deployed on Railway
```

- **Frontend**: Next.js 15 + TypeScript + Tailwind CSS 鈫?deployed on **Vercel**
- **Signal Server**: Express + Socket.IO 鈫?deployed on **Railway**
- **File Transfer**: Direct P2P via WebRTC DataChannel (no server storage)

---

## Deployment Guide

### Prerequisites

1. **GitHub account** 鈥?to host the repository
2. **Vercel account** 鈥?free at [vercel.com](https://vercel.com)
3. **Railway account** 鈥?free at [railway.app](https://railway.app)
4. **Node.js 20+** installed locally
5. **Git** installed locally

---

### Step 1: Push to GitHub

```bash
# Navigate to the project
cd flashdrop

# Initialize git repository
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit: FlashDrop P2P file transfer"

# Create a GitHub repository named "flashdrop"
# (Do this at https://github.com/new 鈥?do NOT initialize with README)

# Link and push
git remote add origin https://github.com/YOUR_USERNAME/flashdrop.git
git branch -M main
git push -u origin main
```

---

### Step 2: Deploy Signal Server to Railway

#### 2a. Create Railway project

```bash
# Install Railway CLI (one time)
npm install -g @railway/cli

# Login
railway login

# Create project from the flashdrop directory
cd flashdrop
railway init
```

This creates a `railway.json` file (already included in the project). Follow the prompts to name your project (e.g., `flashdrop-signal`).

#### 2b. Deploy

```bash
# Deploy the server
railway up --detach
```

#### 2c. Get the production URL

```bash
# Get the public URL
railway domain
```

This will output something like:
```
https://flashdrop-signal.up.railway.app
```

**Save this URL** 鈥?you'll need it for the frontend configuration.

#### 2d. Verify the server is running

Open `https://flashdrop-signal.up.railway.app/health` in your browser. You should see:
```json
{ "status": "ok", "uptime": 123, "timestamp": 1712345678000 }
```

---

### Step 3: Deploy Frontend to Vercel

#### 3a. Connect GitHub repo to Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Click **"Continue with GitHub"** and authorize Vercel
3. Find and select your `flashdrop` repository
4. Vercel auto-detects Next.js 鈥?the defaults are correct

#### 3b. Configure environment variables

In the Vercel deployment wizard, add this environment variable:

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_SIGNAL_SERVER` | `https://flashdrop-signal.up.railway.app` |
| `NEXT_PUBLIC_SIGNAL_URL` | `https://flashdrop-signal.up.railway.app` |

**Both variables must be set to the same Railway URL.**

Optional TURN variables (only if you have a TURN server):

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_TURN_URL` | `turn:your-turn-server.com:3478` |
| `NEXT_PUBLIC_TURN_USERNAME` | `your-username` |
| `NEXT_PUBLIC_TURN_PASSWORD` | `your-password` |

#### 3c. Deploy

Click **"Deploy"**. Vercel will build and deploy the frontend automatically.

Wait for the deployment to finish. You'll get a URL like:
```
https://flashdrop.vercel.app
```

#### 3d. Custom domain (optional)

In the Vercel dashboard 鈫?your project 鈫?**Domains**, you can add a custom domain.

---

### Step 4: Verify Everything Works

#### 4a. Test WebRTC signaling

1. Open the frontend URL in **two separate browser tabs** (or two different devices)
2. Both tabs should show a **6-digit device code** with a green "Online" indicator
3. In one tab, enter the other tab's code in the **"Connect to Device"** field
4. Click **Connect**
5. Both tabs should show a **"Connected"** status with peer details

#### 4b. Test file transfer

1. After connecting, drag and drop a file into the dropzone or click **"Select Files"**
2. The other tab should see an **"Incoming Transfer"** modal
3. Click **Accept**
4. Watch the file transfer with progress bar, speed, and ETA
5. When complete, the receiver's browser will download the file

---

## Environment Variables Reference

### Frontend (set in Vercel dashboard)

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SIGNAL_SERVER` | 鉁?| Full URL of the Railway signal server |
| `NEXT_PUBLIC_SIGNAL_URL` | 鉁?| Same as SIGNAL_SERVER (fallback) |
| `NEXT_PUBLIC_TURN_URL` | 鉂?| TURN server URL for NAT traversal |
| `NEXT_PUBLIC_TURN_USERNAME` | 鉂?| TURN server username |
| `NEXT_PUBLIC_TURN_PASSWORD` | 鉂?| TURN server password |

### Signal Server (set in Railway dashboard)

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | 鉁?| Automatically set by Railway 鈥?do not override |

No additional server env vars are required. The `PORT` variable is provided automatically by Railway.

---

## Local Development

```bash
# Install dependencies
cd flashdrop
npm install

# Start both frontend and signal server
npm run dev
```

This starts:
- **Frontend**: http://localhost:3000
- **Signal server**: http://localhost:3001

Open two browser tabs to http://localhost:3000 and test file transfer.

---

## Troubleshooting

### "Signal server not running" / Connection refused

**Cause**: The frontend cannot reach the signal server.

**Fix**: 
1. Verify the signal server is deployed: `curl https://your-signal.up.railway.app/health`
2. Check that `NEXT_PUBLIC_SIGNAL_SERVER` is set correctly in Vercel
3. Railway free tier spins down after inactivity 鈥?the first request may take 10-30 seconds to wake up
4. Add a monitoring service (like UptimeRobot) to keep Railway instance awake

### WebRTC connection fails / "No device found"

**Cause**: The Socket.IO signaling connection is working, but WebRTC ICE negotiation fails.

**Fix**:
1. Both peers must be on different network paths (test from different devices or use mobile hotspot)
2. If both peers are on the same local network, WebRTC should work via STUN
3. If behind restrictive NAT/firewalls, configure a TURN server
4. Check browser console for ICE errors

### File transfer starts but stalls

**Cause**: Network conditions or firewall blocking WebRTC data.

**Fix**:
1. Try transferring a small file first (< 10 MB)
2. Check the Debug Panel (dev only) for retransmission count
3. If retransmissions are high, configure a TURN server
4. Try on a different network

### "File verification failed"

**Cause**: SHA-256 checksum mismatch 鈥?file was corrupted during transfer.

**Fix**:
1. This is extremely rare with reliable DataChannels
2. Try transferring the file again
3. If persistent, check network stability

### Railway health check fails

**Cause**: The signal server is not responding within Railway's timeout.

**Fix**:
1. Check Railway logs: `railway logs`
2. Verify the `/health` endpoint is accessible
3. Increase healthcheck timeout in `railway.json` if needed

### Build fails on Vercel

**Cause**: Missing dependency or configuration issue.

**Fix**:
1. Check Vercel build logs
2. Verify `package.json` has all required dependencies
3. Ensure `vercel.json` is present in the root of the repository
4. Local build test: `npm run build`

---

## File Structure

```
flashdrop/
鈹溾攢鈹€ server/
鈹?  鈹斺攢鈹€ index.ts              # Signal server (Express + Socket.IO)
鈹溾攢鈹€ src/
鈹?  鈹溾攢鈹€ app/
鈹?  鈹?  鈹溾攢鈹€ layout.tsx         # Root layout
鈹?  鈹?  鈹溾攢鈹€ page.tsx           # Homepage with full P2P transfer flow
鈹?  鈹?  鈹斺攢鈹€ globals.css        # Global styles
鈹?  鈹溾攢鈹€ components/
鈹?  鈹?  鈹溾攢鈹€ connection-info.tsx
鈹?  鈹?  鈹溾攢鈹€ connection-panel.tsx
鈹?  鈹?  鈹溾攢鈹€ debug-panel.tsx
鈹?  鈹?  鈹溾攢鈹€ device-code-card.tsx
鈹?  鈹?  鈹溾攢鈹€ dropzone.tsx
鈹?  鈹?  鈹溾攢鈹€ file-picker.tsx
鈹?  鈹?  鈹溾攢鈹€ peer-status.tsx
鈹?  鈹?  鈹溾攢鈹€ transfer-progress.tsx
鈹?  鈹?  鈹溾攢鈹€ transfer-queue.tsx
鈹?  鈹?  鈹斺攢鈹€ transfer-request-modal.tsx
鈹?  鈹斺攢鈹€ lib/
鈹?      鈹溾攢鈹€ transfer/           # P2P file transfer logic
鈹?      鈹?  鈹溾攢鈹€ checksum.ts
鈹?      鈹?  鈹溾攢鈹€ chunk-header.ts
鈹?      鈹?  鈹溾攢鈹€ chunk-manager.ts
鈹?      鈹?  鈹溾攢鈹€ file-metadata.ts
鈹?      鈹?  鈹溾攢鈹€ sliding-window.ts
鈹?      鈹?  鈹溾攢鈹€ speed-calculator.ts
鈹?      鈹?  鈹溾攢鈹€ transfer-manager.ts
鈹?      鈹?  鈹溾攢鈹€ transfer-queue.ts
鈹?      鈹?  鈹斺攢鈹€ transfer-types.ts
鈹?      鈹斺攢鈹€ webrtc/             # WebRTC connection management
鈹?          鈹溾攢鈹€ connection-state.ts
鈹?          鈹溾攢鈹€ data-channel.ts
鈹?          鈹溾攢鈹€ ice-manager.ts
鈹?          鈹溾攢鈹€ peer-manager.ts
鈹?          鈹斺攢鈹€ webrtc-types.ts
鈹溾攢鈹€ vercel.json                 # Vercel deployment config
鈹溾攢鈹€ Dockerfile                  # Railway container config
鈹溾攢鈹€ railway.json                # Railway deployment config
鈹溾攢鈹€ .env.example                # Environment variable template
鈹溾攢鈹€ .gitignore
鈹溾攢鈹€ package.json
鈹溾攢鈹€ tsconfig.json
鈹溾攢鈹€ next.config.ts
鈹溾攢鈹€ tailwind.config.ts
鈹斺攢鈹€ postcss.config.mjs
```