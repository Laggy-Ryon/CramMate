import { createClient } from "@/lib/supabase/client";

export async function signInAsDemoUser(): Promise<void> {
  const email = process.env.NEXT_PUBLIC_DEMO_EMAIL;
  const password = process.env.NEXT_PUBLIC_DEMO_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "Demo credentials are not configured in frontend/.env.local yet."
    );
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw new Error(error.message);
  }
}
