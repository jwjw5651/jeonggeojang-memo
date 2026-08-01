import { createClient } from "@supabase/supabase-js";

// This "publishable" key is safe to expose in frontend code — it only
// grants access according to the Row Level Security policies configured
// on the database (see the `entries` table policy: users can only read/
// write rows where auth.uid() = user_id).
const SUPABASE_URL = "https://gjohpxrljxoavlydmhuy.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_4jGrzGP0liXa37gKWMr04Q_8Z5_OhN2";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
