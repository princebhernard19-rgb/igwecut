/**
 * One door for all data. With Supabase keys set (see .env.example) the app uses the real
 * backend. Without them it falls back to local mode, where everything stays in this browser.
 */
import * as local from './dbLocal';
import * as remote from './dbRemote';

export const isRemote = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const impl = isRemote ? remote : local;

export const getUser = impl.getUser;
export const sendSignInLink = impl.sendSignInLink;
export const signOut = impl.signOut;
export const deleteAccount = impl.deleteAccount;
export const listProjects = impl.listProjects;
export const getProject = impl.getProject;
export const createProject = impl.createProject;
export const saveProject = impl.saveProject;
export const deleteProject = impl.deleteProject;
export const listAssets = impl.listAssets;
export const putAsset = impl.putAsset;
export const getAssetBlob = impl.getAssetBlob;
export const deleteAsset = impl.deleteAsset;
