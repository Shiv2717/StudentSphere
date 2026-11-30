/* Shared Firebase initialization for the student workspace. */
const projectId = 'student-sphere-bb396';
const accountApp = firebase.apps.length ? firebase.app() : firebase.initializeApp({
  apiKey: 'AIzaSyB6vh2QCsxMHU9rQ99GxSEFDkT7cgnrduQ',
  authDomain: projectId + '.firebaseapp.com',
  projectId,
  databaseURL: 'https://' + projectId + '-default-rtdb.firebaseio.com'
});
const accountAuth = accountApp.auth();
const studentRecord = uid => accountApp.firestore().collection('students').doc(uid);
async function signOutStudent() {
  await accountAuth.signOut();
  localStorage.removeItem('isLoggedIn');
  location.replace('login.html');
}
