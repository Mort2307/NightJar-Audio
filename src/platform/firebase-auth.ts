import { initializeApp, getApps } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getMultiFactorResolver,
  multiFactor,
  TotpMultiFactorGenerator,
  type MultiFactorError,
  type MultiFactorResolver,
  type TotpSecret,
  onAuthStateChanged,
  reauthenticateWithCredential,
  EmailAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';

const firebaseApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
if (!firebaseApiKey || !/^AIza[0-9A-Za-z_-]{35}$/.test(firebaseApiKey)) {
  throw new Error('Nightjar Firebase configuration is missing or invalid. Check VITE_FIREBASE_API_KEY in the production build environment.');
}

const firebaseConfig = {
  apiKey: firebaseApiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? 'nightjar-audio.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'nightjar-audio',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? 'nightjar-audio.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '981039114349',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '1:981039114349:web:80defbb59c7a56889af764',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? 'G-QRMGT02JRD',
};

export const firebaseApp = getApps()[0] ?? initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
const persistenceReady = setPersistence(firebaseAuth, browserLocalPersistence).catch(error => {
  console.warn('Nightjar could not initialise persistent Firebase authentication', error);
});

export type NightjarIdentity = {
  userId: string;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
};

const mapUser = (user: User): NightjarIdentity => ({
  userId: user.uid,
  email: user.email,
  name: user.displayName,
  emailVerified: user.emailVerified,
});

export type TotpChallenge = MultiFactorResolver;
export const nightjarAuth = {
  totpChallenge(error:unknown):TotpChallenge|null {
    if(!error||typeof error!=='object'||!('code' in error)||error.code!=='auth/multi-factor-auth-required')return null;
    const resolver=getMultiFactorResolver(firebaseAuth,error as MultiFactorError);
    if(!resolver.hints.some(h=>h.factorId===TotpMultiFactorGenerator.FACTOR_ID))throw new Error('This account requires a second factor that this Nightjar version does not yet support. Contact an owner for recovery; no access is bypassed.');
    return resolver;
  },
  async completeTotp(resolver:TotpChallenge,enrollmentId:string,code:string){
    if(!/^\d{6}$/.test(code)||!resolver.hints.some(h=>h.uid===enrollmentId&&h.factorId===TotpMultiFactorGenerator.FACTOR_ID))throw new Error('Enter a valid six-digit authenticator code.');
    const credential=await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(enrollmentId,code));
    await credential.user.getIdToken(true);
    return mapUser(credential.user);
  },
  async startIntelligenceTotp(password:string):Promise<TotpSecret>{
    const user=firebaseAuth.currentUser;
    if(!user?.email||!user.emailVerified)throw new Error('Verified email sign-in required.');
    if(multiFactor(user).enrolledFactors.length)throw new Error('An MFA method is already enrolled. Sign out and sign in using your authenticator, or contact an owner for recovery.');
    await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password));
    if(firebaseAuth.currentUser?.uid!==user.uid)throw new Error('Account changed during verification.');
    return TotpMultiFactorGenerator.generateSecret(await multiFactor(user).getSession());
  },
  async finishIntelligenceTotp(secret:TotpSecret,code:string,expectedUid:string){
    const user=firebaseAuth.currentUser;
    if(!user||user.uid!==expectedUid||!user.emailVerified||multiFactor(user).enrolledFactors.length||!/^\d{6}$/.test(code))throw new Error('MFA enrollment is no longer valid. Start again.');
    await multiFactor(user).enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret,code),'NightJar authenticator');
    await user.getIdToken(true);
  },
  async changePasswordAfterTotp(nextPassword:string,expectedUid:string){
    const user=firebaseAuth.currentUser;
    if(!user||user.uid!==expectedUid)throw new Error('Account changed during verification.');
    // Firebase enforces recent authentication at updatePassword.
    await updatePassword(user,nextPassword);
  },
  observe(callback: (identity: NightjarIdentity | null) => void) {
    return onAuthStateChanged(firebaseAuth, (user) => callback(user ? mapUser(user) : null));
  },

  current(): NightjarIdentity | null {
    return firebaseAuth.currentUser ? mapUser(firebaseAuth.currentUser) : null;
  },

  async register(email: string, password: string) {
    await persistenceReady;
    const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
    let verificationSent = true;
    try {
      await sendEmailVerification(credential.user);
    } catch {
      verificationSent = false;
    }
    return { identity: mapUser(credential.user), verificationSent };
  },

  async signIn(email: string, password: string) {
    await persistenceReady;
    const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
    return mapUser(credential.user);
  },

  async signOut() {
    await signOut(firebaseAuth);
  },

  async resendVerification() {
    if (!firebaseAuth.currentUser) throw new Error('auth/no-current-user');
    await sendEmailVerification(firebaseAuth.currentUser);
  },

  async reloadIdentity() {
    if (!firebaseAuth.currentUser) return null;
    await firebaseAuth.currentUser.reload();
    if (firebaseAuth.currentUser.emailVerified) {
      await firebaseAuth.currentUser.getIdToken(true);
    }
    return mapUser(firebaseAuth.currentUser);
  },

  async resetPassword(email: string) {
    await sendPasswordResetEmail(firebaseAuth, email.trim());
  },

  async reauthenticate(password: string) {
    const user = firebaseAuth.currentUser;
    if (!user?.email) throw new Error('Sign in with email and password before managing passkeys.');
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    await user.getIdToken(true);
  },

  async changePassword(currentPassword: string, nextPassword: string) {
    const user = firebaseAuth.currentUser;
    if (!user?.email) throw new Error('auth/no-current-user');
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await updatePassword(user, nextPassword);
  },

  async idToken(forceRefresh = false) {
    if (!firebaseAuth.currentUser) return null;
    return firebaseAuth.currentUser.getIdToken(forceRefresh);
  },
};
