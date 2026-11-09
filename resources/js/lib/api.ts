import axios from 'axios';
import { appBase } from './config';

const root = appBase();

export const api = axios.create({
  baseURL: `${root}/api`,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export async function ensureCsrf(): Promise<void> {
  await axios.get(`${root}/sanctum/csrf-cookie`, { withCredentials: true });
}

export function isRequestCanceled(error: unknown): boolean {
  return axios.isCancel(error) || (axios.isAxiosError(error) && error.code === 'ERR_CANCELED');
}
