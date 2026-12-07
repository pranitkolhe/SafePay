/** SafePay API client — axios + SecureStore JWT. No hardcoded data: every
 * screen loads from these endpoints and shows an error state on failure. */
import axios, { AxiosError } from 'axios';
import * as SecureStore from 'expo-secure-store';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8001';
const TOKEN_KEY = 'safepay_token';

export const api = axios.create({ baseURL: `${BASE_URL}/api/v1`, timeout: 15000 });

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export async function saveToken(token: string) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}
export async function clearToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
export async function hasToken(): Promise<boolean> {
  return (await SecureStore.getItemAsync(TOKEN_KEY)) != null;
}

export function apiErrorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    const detail = err.response?.data?.detail;
    if (typeof detail === 'string') {
      if (detail === 'sms_unavailable') return 'SMS is not configured yet. Ask the admin to add Twilio keys.';
      if (detail === 'insufficient_balance') return 'Insufficient balance.';
      if (detail === 'invalid_upi_pin') return 'Wrong UPI PIN. Try again.';
      if (detail === 'invalid_current_upi_pin') return 'The current UPI PIN is wrong. Try again.';
      if (detail === 'invalid_credentials') return 'Wrong phone number or password.';
      if (detail === 'invalid_receiver_phone') return 'Enter a valid phone number.';
      if (detail === 'receiver_not_found') return 'That UPI ID was not found on SafePay.';
      if (detail === 'verification_expired') return 'This verification expired after 15 minutes. Please try the payment again.';
      if (detail === 'transaction_not_pending') return 'This payment is no longer waiting for verification.';
      if (detail === 'database_unavailable') return 'SafePay is temporarily unable to reach the database. Please try again in a moment.';
      return detail.replaceAll('_', ' ');
    }
    if (err.response?.status === 402) return 'Insufficient balance.';
    if (err.code === 'ECONNABORTED') return 'Server took too long to respond.';
    if (!err.response) return 'Could not reach the SafePay server. Check the connection and API URL.';
  }
  return 'Something went wrong. Please try again.';
}

/* ---------- Types ---------- */

export interface User {
  id: number; full_name: string; phone: string; email: string; upi_id: string;
  avatar_url?: string | null; date_of_birth?: string | null; gender?: string | null;
  address?: string | null; city?: string | null; state?: string | null;
  pincode?: string | null; is_verified: boolean; has_upi_pin?: boolean; created_at: string;
}
export interface Wallet { balance: number; currency: string }
export interface Transaction {
  id: number; sender_id: number; receiver_id?: number | null; amount: number;
  type: string; status: string; category?: string | null; note?: string | null;
  upi_ref: string; latitude?: number | null; longitude?: number | null;
  city?: string | null; balance_after?: number | null; created_at: string;
  sender_name?: string | null; receiver_name?: string | null;
  receiver_is_invited?: boolean;
}
export interface Contact {
  full_name: string; phone: string; upi_id?: string | null;
  is_app_user: boolean; is_invited?: boolean; refer?: boolean; refer_text?: string | null;
}
export interface NotificationItem {
  id: number; title: string; body: string; type: string;
  transaction_id?: number | null; is_read: boolean; created_at: string;
}
export interface Biller { id: string; name: string; category: string }
export interface RiskAssessment {
  transaction_id: number;
  model_version: string;
  risk_score: number;
  decision: string;
  reasons: string | null;
  created_at: string;
}

/* ---------- Auth ---------- */

export async function register(data: { full_name: string; phone: string; email: string; password: string; upi_pin?: string }) {
  const res = await api.post<{ access_token: string }>('/auth/register', data);
  await saveToken(res.data.access_token);
  return res.data;
}
export async function login(phone: string, password: string) {
  const res = await api.post<{ access_token: string }>('/auth/login', { phone, password });
  await saveToken(res.data.access_token);
  return res.data;
}
export async function logout() { await clearToken(); }
export async function sendOtp(phone: string) {
  const res = await api.post('/auth/send-otp', { phone });
  return res.data;
}
export async function verifyOtp(phone: string, code: string) {
  const res = await api.post<{ verified: boolean }>('/auth/verify-otp', { phone, code });
  return res.data;
}
export async function getMe(): Promise<User> {
  return (await api.get<User>('/auth/me')).data;
}

/* ---------- User / wallet ---------- */

export async function updateProfile(data: Partial<User>): Promise<User> {
  return (await api.put<User>('/users/me', data)).data;
}
export async function setUpiPin(upi_pin: string, current_upi_pin?: string) {
  return (await api.post('/users/me/upi-pin', { upi_pin, current_upi_pin })).data;
}
export async function getMyQr(): Promise<{ upi_id: string; name: string; payload: string }> {
  return (await api.get('/users/me/qr')).data;
}
export async function getBalance(): Promise<Wallet> {
  return (await api.get<Wallet>('/wallet/balance')).data;
}
export async function addMoney(amount: number, note?: string): Promise<Transaction> {
  return (await api.post<Transaction>('/wallet/add-money', { amount, note })).data;
}

/* ---------- Transactions ---------- */

export async function sendMoney(data: {
  receiver_phone?: string; receiver_upi_id?: string; amount: number; upi_pin: string;
  note?: string; category?: string; latitude?: number; longitude?: number;
  city?: string; device_info?: string;
}): Promise<Transaction> {
  return (await api.post<Transaction>('/transactions/send', data)).data;
}
export async function requestMoney(data: { payer_phone?: string; payer_upi_id?: string; amount: number; note?: string }): Promise<Transaction> {
  return (await api.post<Transaction>('/transactions/request', data)).data;
}
export async function listTransactions(params?: { type?: string; status?: string; search?: string; limit?: number; offset?: number }): Promise<Transaction[]> {
  return (await api.get<Transaction[]>('/transactions', { params })).data;
}
export async function getTransaction(id: number): Promise<Transaction> {
  return (await api.get<Transaction>(`/transactions/${id}`)).data;
}
export async function confirmPayment(id: number, upi_pin: string): Promise<Transaction> {
  return (await api.post<Transaction>(`/transactions/${id}/confirm`, { upi_pin })).data;
}
export async function denyPayment(id: number): Promise<Transaction> {
  return (await api.post<Transaction>(`/transactions/${id}/deny`)).data;
}
export async function getTransactionRisk(id: number): Promise<RiskAssessment> {
  return (await api.get<RiskAssessment>(`/transactions/${id}/risk`)).data;
}

/* ---------- Contacts / QR / bills / notifications ---------- */

export async function searchContacts(q: string): Promise<Contact[]> {
  return (await api.get<Contact[]>('/contacts/search', { params: { q } })).data;
}
export async function listContacts(): Promise<Contact[]> {
  return (await api.get<Contact[]>('/contacts')).data;
}
export async function referContact(phone: string, name?: string) {
  return (await api.post('/contacts/refer', { phone, name })).data;
}
export async function parseQr(raw: string): Promise<{ is_upi: boolean; parsed: Record<string, string> }> {
  return (await api.post('/qr/parse', { raw })).data;
}
export async function listNotifications(): Promise<NotificationItem[]> {
  return (await api.get<NotificationItem[]>('/notifications')).data;
}
export async function markNotificationRead(id: number) {
  return (await api.post(`/notifications/${id}/read`)).data;
}
export async function listBillers(): Promise<Biller[]> {
  return (await api.get<Biller[]>('/bills/billers')).data;
}
export async function payBill(biller_id: string, amount: number, account_number?: string) {
  return (await api.post<Transaction>('/bills/pay', { biller_id, amount, account_number })).data;
}
export async function recharge(biller_id: string, amount: number, account_number?: string) {
  return (await api.post<Transaction>('/bills/recharge', { biller_id, amount, account_number })).data;
}
export async function health(): Promise<{ status: string; dbConfigured: boolean; twilioConfigured: boolean }> {
  const res = await axios.get(`${BASE_URL}/health`, { timeout: 8000 });
  return res.data;
}
