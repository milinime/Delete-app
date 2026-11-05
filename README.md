# Delete-app

## Render Deployment (100% Free Tier)

This repository is configured as a Render Node web service in `render.yaml` on the **Free** plan. It does not require any paid persistent disks because data is stored in MongoDB Atlas and files are encrypted and stored in Supabase Storage.

### 1. Environment Variables on Render

In your Render dashboard (or during Blueprint creation), set:

- `MONGODB_URI`: Your MongoDB Atlas connection string (e.g. `mongodb+srv://...`)
- `SUPABASE_URL`: `https://miqgiynhklakfngtcpwk.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase service role secret key
- `SUPABASE_STORAGE_BUCKET`: `task-files`
- `NODE_ENV`: `production`

Render supplies `PORT` automatically at runtime and exposes `/api/health` for health checks. Set `PUBLIC_BASE_URL` only when generated links need to use a custom public domain.

### 2. Local Development

1. Create a `.env` file in the root directory:
   ```env
   MONGODB_URI="your-mongodb-connection-string"
   SUPABASE_URL="https://miqgiynhklakfngtcpwk.supabase.co"
   SUPABASE_SERVICE_ROLE_KEY="your-supabase-service-role-key"
   SUPABASE_STORAGE_BUCKET="task-files"
   ```

2. Install dependencies and start:
   ```sh
   npm install
   npm start
   ```

3. Open `http://localhost:3000`.

2. Install dependencies and start:
   ```sh
   npm install
   npm start
   ```

3. Open `http://localhost:3000`.

