/* Shared Firebase initialization for the student workspace. */
const accountApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.studentFirebaseConfig);
const accountAuth = accountApp.auth();
const studentRecord = uid => accountApp.firestore().collection('students').doc(uid);
async function signOutStudent() {
  await accountAuth.signOut();
  localStorage.removeItem('isLoggedIn');
  location.replace('login.html');
}
