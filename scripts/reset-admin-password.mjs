import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';

const rl = createInterface({
  input: process.stdin,
  output: process.stdout
});

try {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('Supabase environment variables missing');
  }

  const email = (await rl.question('Admin email: ')).trim();

  const password = randomBytes(24).toString('base64url');

  const supabase = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  const { data, error } =
    await supabase.auth.admin.listUsers();

  if (error) throw error;

  const user = data.users.find(
    u => u.email?.toLowerCase() === email.toLowerCase()
  );

  if (!user) throw new Error('Admin user not found');

  const { error: updateError } =
    await supabase.auth.admin.updateUserById(user.id, {
      password
    });

  if (updateError) throw updateError;

  console.log('\nPassword updated successfully.');
  console.log('Temporary password:', password);
  console.log('Store it securely and change it after login.');

} catch (error) {
  console.error('Error:', error.message);
} finally {
  rl.close();
}