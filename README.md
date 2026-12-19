# Mahigo MyLife

**A 3D WebGL virtual social world affiliated with Mahigo Internationals.**  
*Created by Nintendo of Bangladesh (SonarBangla).*

Explore a vibrant toon-shaded town plaza, enter customizable 3D buildings and homes, meet 36 patrolling NPCs and playing kids with proximity speech, earn Azure Coins, switch between 1st/2nd/3rd-person cameras, and hang out with friends online over WebSockets, PeerJS, and Firebase Cloud Save.

---

## Key Features

### 3D World, Landmarks & Interiors
- **Expanded Mahigo Town**: Walk freely across **Mahigo Plaza**, a children's **Playground** (swings, seesaw, merry-go-round), **SAARC Travel Terminal**, residential avenues, and cultural districts.
- **24 Enterable 3D Buildings & Shops**:
  - **Residences & Hospitality**: Mahigo Home, NPC Apartments *(with interactive Capsule Hotel sleeping pods)*, Maple Cottage, Bluebell Villa, Rose Terrace.
  - **Stores & Dining**: Shwapno, Artisan, Tilottoma (Toto), KFC, Muji Stationery, BigC Superstore, Krungsri Bank Lounge, Café Amazon, Bangabazar Street Store, Book Bazaar, Mishti Ghar, Community Bakery, Fuchkawala Cart, Chai Stall.
  - **Civic & Sacred Landmarks**: Baitul Noor Mosque, Dhakeshwari Mandir, Aozora Shinto Temple, St. Mary's Church, Mahigo Hospital.
- **Door-Side Spawns & Collisions**: Entering via door or directory spawns you inside cleanly, and exiting any building returns you right outside that building's entrance with full collision around structures, NPCs, playground props, and interior Capsule Hotel pods.

### Authentic 3D Mii Avatars & Character Life
- **FFL.js & Arian Kordi Mii Integration**: Supports Mii Studio customization, NNID/PNID lookup (`/api/mii/lookup`), 3D GLB head rendering (`/api/mii/glb`) with automatic procedural fallback, 46 facial expressions (`0–45`), outfits, accessories, and country flag badges across 22 nations (+ Global).
- **Lively NPCs & Kids**: Shopkeepers stand outside their venues, Plaza residents patrol and greet passersby, kids hop around the playground, and at Night/Midnight residents walk to **NPC Apartments** to sleep in the Capsule Hotel.
- **Proximity Auto-Speaking & Bing TTS**: Walking near any Mii triggers contextual dialogue bubbles and speech powered server-side by the `lazypy.ro` Microsoft Bing TTS proxy (`/api/tts`).
- **Procedural Character & World Audio (`Web Audio`)**: Dedicated jump, landing stomp, walking/running footsteps, bump, coin pickup, laugh, cry, angry, scream, sleep, and emote sound effects.
- **23 Synced OST Tracks**: Every building interior and world zone maps automatically to a distinct multi-channel procedural soundtrack (e.g., *Mandir Evening Bells*, *Baitul Noor Serenity*, *Bangabazar Festive Adda*, *Healing Ward Serenity*, *KFC Crispy Groove*, *Muji Minimal Zen*, and more).

### Gameplay, Cameras, Controls & Accessibility
- **3 Camera Perspectives**: Toggle between **1st POV** (with animated viewmodel arm & carried item), **2nd POV** (front selfie view), and **3rd POV** follow camera (`V`).
- **Interactive Items & World Drops**: Carry, use (`Q`), cycle (`R`), or drop (`X`) items into the 3D world—including Blue Bubble Tea, Night Lantern, Mahigo Umbrella, Selfie Camera, Plaza Football, Acoustic Guitar, Mango Lassi, Kacchi Bento, Matcha Mochi, and **Empty Hands**.
- **Desktop & Mobile Ready**:
  - **Desktop**: Keyboard + optional Pointer Lock mouse look + custom desktop cursor with trailing effects.
  - **Mobile / Touch**: Dedicated responsive virtual analog joystick, Sprint toggle, Jump, Interact, and POV touch controls (desktop custom cursor automatically stays hidden on touch devices).
- **Fonts & Localization**: Switch UI fonts dynamically between **Outfit**, **Roboto**, **Inter**, **Amaranth**, **Atkinson Hyperlegible**, **Plus Jakarta Sans**, **Anek Bangla**, **Atma**, and **Baloo Da 2**, with multi-language HUD support.

---

## Controls

| Action | Desktop | Mobile / HUD |
| --- | --- | --- |
| Move | `W A S D` or Arrow Keys | Left Virtual Joystick |
| Sprint | Hold `Shift` or `Ctrl` | Sprint Touch Button |
| Jump | `Space` | Jump Button |
| Look Around | Mouse Drag / Pointer Lock / `J` & `L` | Touch Drag |
| Interact / Enter / Exit | `E` | `[E]` Context Prompt Button |
| Switch Camera POV | `V` | `[1ST / 2ND / 3RD POV]` Button |
| Use Carried Item | `Q` | `[Q]` Item Action Button |
| Cycle Carried Item | `R` | Swap Carried Item Button |
| Drop / Pick Up Item | `X` | `[X]` Drop / Pickup Prompt |
| Emotes | `F` (Love) / `G` (Wink) | Emote Dock Button |

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Three.js, Lucide Icons
- **Backend**: Express 4 (`server.ts`), WebSocket Server (`ws` on `/ws`), local JSON auth/profile store (`data/accounts.json`)
- **Multiplayer & Cloud Persistence**: WebSocket live plaza presence & chat, PeerJS P2P rooms, Firebase Authentication & Cloud Firestore (`firebase-applet-config.json`, `firestore.rules`)
- **External Service Proxies (`server.ts`)**: `lazypy.ro` TTS proxy (`/api/tts`), Mii lookup & GLB proxy (`/api/mii/lookup`, `/api/mii/glb`)

---

## Getting Started

### Prerequisites
- **Node.js** (v20+ recommended)
- **npm**

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` if running locally and configure any desired runtime variables:

```env
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

### 3. Start the Development Server
Runs Express + WebSockets (`/ws`) + Vite middleware on **port 3000**:
```bash
npm run dev
```
Open `http://localhost:3000` (or `http://localhost:3000/?autostart=1` to jump directly into Mahigo Plaza).

### 4. Production Build & Start
```bash
npm run build
npm start
```

### 5. Type Check & Unit Tests
```bash
npm run lint
npx tsx --test server/authStore.test.ts src/game/rules.test.ts
```

---

## Project Structure

```text
├── server.ts                    # Express API, TTS/Mii proxies, local account endpoints & /ws multiplayer
├── server/
│   ├── authStore.ts             # PBKDF2 account store & session management
│   └── authStore.test.ts        # Auth store unit tests
├── src/
│   ├── App.tsx                  # Main game state, modals, audio & multiplayer coordination
│   ├── audio/switchAudio.ts     # Procedural Web Audio SFX & multi-track OST synthesizer
│   ├── components/              # WorldCanvas, HUD, MiiStudio, MobileControls, Shop/Chat/Settings modals
│   ├── game/
│   │   ├── worldData.ts         # Buildings, NPCs, shops, OST tracks, collision & spawn rules
│   │   ├── types.ts             # Core TypeScript types & zone/OST unions
│   │   ├── fonts.ts             # Dynamic font stack registry
│   │   ├── i18n.ts              # Localization strings
│   │   └── rules.test.ts        # World geometry, OST, spawn & NPC placement tests
│   ├── services/                # Firebase sync, PeerJS multiplayer, WebSocket client, Bing TTS & auth API
│   └── three/                   # Three.js world builder, articulated Mii rig & GLB/FFL head loaders
├── firestore.rules              # Firestore security rules
└── vite.config.ts               # Vite & Tailwind CSS configuration
```
