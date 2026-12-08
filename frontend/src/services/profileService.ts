import api from './api';
import type { User, MessageResponse } from '../types';

export interface Profile extends User {
    created_at: string;
}
export interface ProfileResponse {
    success: boolean;
    profile: Profile;
}
export interface ProfileInput {
    name: string;
    email: string;
    currentPassword: string;
}
export interface PasswordInput {
    currentPassword: string;
    newPassword: string;
}
function config(token: string) {
    return { headers: { Authorization: 'Bearer ' + token } };
}
export async function getProfile(token: string): Promise<ProfileResponse> {
    return (await api.get<ProfileResponse>('/auth/profile', config(token))).data;
}
export async function updateProfile(input: ProfileInput, token: string): Promise<ProfileResponse> {
    return (await api.patch<ProfileResponse>('/auth/profile', input, config(token))).data;
}
export async function changePassword(input: PasswordInput, token: string): Promise<MessageResponse> {
    return (await api.patch<MessageResponse>('/auth/profile/password', input, config(token))).data;
}
