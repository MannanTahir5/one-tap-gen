'use server';

import { redirect } from 'next/navigation';
import { sessionDb, serviceDb } from '@/lib/supabase';

export async function login(form: FormData) {
  const email = String(form.get('email') || '').trim();
  const password = String(form.get('password') || '');

  if (!email || !password) {
    redirect('/admin/login?error=1');
  }

  const db = await sessionDb();

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    console.error('AUTH LOGIN FAILED:', error?.message || 'No user returned');
    redirect('/admin/login?error=1');
  }

  const check = await serviceDb()
    .from('admin_users')
    .select('user_id')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (check.error || !check.data) {
    console.error(
      'ADMIN CHECK FAILED:',
      check.error?.message || 'Admin record not found'
    );

    await db.auth.signOut();
    redirect('/admin/login?error=1');
  }

  redirect('/admin');
}

export async function logout() {
  const db = await sessionDb();
  await db.auth.signOut();
  redirect('/admin/login');
}