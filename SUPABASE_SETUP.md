# Connecting SpotShare to Supabase (Cloud Database & Accounts)

SpotShare runs in **Local Demo Mode** automatically until you add your Supabase keys. Follow these beginner steps whenever you want real multi-user accounts and shared cloud bookings:

1. **Create a free Supabase project**
   - Go to [supabase.com](https://supabase.com), sign up, and click **New Project**.
   - Choose a project name (for example `spotshare`) and database password.

2. **Create the database tables**
   - In your Supabase dashboard, open **SQL Editor** → **New query**.
   - Open `schema.sql` from this folder, copy the entire file, paste it into the SQL Editor, and click **Run**.
   - This creates `spaces`, `bookings`, `favorites`, security rules (Row Level Security), a cross-user time-conflict helper (`get_space_booked_slots`), and the 8 sample spaces.

3. **Connect your website**
   - In Supabase, open **Project Settings** → **API** (or **Data API** / **API Keys**).
   - Copy your **Project URL** and your **anon / publishable** key (never use the `service_role` secret key in frontend code!).
   - Open `supabase-config.js` and paste them into `url` and `anonKey`.

4. **Test sign-up & cloud sync**
   - *(Tip for easy local testing)*: In Supabase → **Authentication** → **Providers** → **Email**, you can temporarily turn off **Confirm email** while testing so new accounts sign in immediately without waiting for confirmation emails.
   - Refresh `index.html`. The header badge will switch from **Local Demo Mode** to **Cloud Connected**, and you can click **Sign in** to create an account, book spaces, save favorites, and publish host listings to Supabase.
