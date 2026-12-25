# Publishing SpotShare to a Free Live URL

Because SpotShare uses plain HTML, CSS, and JavaScript (with no build step or Node.js required), you can publish it online in under a minute and open it on your phone.

---

## Option 1: Fastest Way (Netlify Drop — No Tools Needed)
1. Open **[app.netlify.com/drop](https://app.netlify.com/drop)** in your browser (sign in or create a free Netlify account if asked).
2. Open **File Explorer** and go to `C:\Users\meesa\Downloads`.
3. Drag the **`parking market`** folder directly onto the Netlify Drop page.
4. Netlify will upload the files and give you a live `https://something-random.netlify.app` URL.
5. Open that URL on your phone and computer!

*(Tip: Whenever you edit a file later, go to your site's **Deploys** tab in Netlify and drag the folder again to update the live site.)*

---

## Option 2: Update Supabase Allowed URLs
After you get your live URL (for example `https://spotshare-demo.netlify.app`):
1. Open your **Supabase Dashboard** → **Authentication** → **URL Configuration**.
2. Set **Site URL** to your new live URL (`https://your-site.netlify.app`).
3. Under **Redirect URLs**, add `https://your-site.netlify.app/**` and click **Save**.

---

## Security Check Before Sharing
- Your `url` and `sb_publishable_...` key in `supabase-config.js` are **safe** to publish in browser code—Supabase protects all user data using Row Level Security (RLS) policies from `schema.sql`.
- Never put a Supabase `service_role` / `secret` key or a Stripe secret key in any file inside this folder.
