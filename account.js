/* Shared Firebase initialization for the student workspace. */
const loopback = ['localhost','127.0.0.1'].includes(location.hostname);
if (loopback && new URLSearchParams(location.search).has('emulators')) {
  sessionStorage.setItem('student-emulators',new URLSearchParams(location.search).get('emulators'));
}
const emulated = loopback && sessionStorage.getItem('student-emulators') === '1';
const projectId = emulated ? 'demo-studentsphere' : 'student-sphere-bb396';
const accountApp = firebase.apps.length ? firebase.app() : firebase.initializeApp({
  apiKey: emulated ? 'demo-key' : 'AIzaSyB6vh2QCsxMHU9rQ99GxSEFDkT7cgnrduQ',
  authDomain: projectId + '.firebaseapp.com',
  projectId,
  databaseURL: 'https://' + projectId + '-default-rtdb.firebaseio.com'
});
const accountAuth = accountApp.auth();
if (emulated) {
  accountAuth.useEmulator('http://127.0.0.1:9099');
  if (accountApp.firestore) accountApp.firestore().useEmulator('127.0.0.1',8080);
  if (accountApp.database) accountApp.database().useEmulator('127.0.0.1',9000);
}
const studentRecord = uid => accountApp.firestore().collection('students').doc(uid);
async function signOutStudent() {
  await accountAuth.signOut();
  localStorage.removeItem('isLoggedIn');
  location.replace('login.html');
}
