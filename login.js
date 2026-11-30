const loginForm = document.getElementById('signin');
async function authenticate(action) {
  const buttons = loginForm.querySelectorAll('button');
  buttons.forEach(button => button.disabled = true);
  const status = document.getElementById('status');
  status.textContent = 'Connecting…';
  try {
    await action();
    location.replace('index.html');
  } catch (error) {
    status.textContent = error.message;
    buttons.forEach(button => button.disabled = false);
  }
}
loginForm.onsubmit = event => {
  event.preventDefault();
  const email = loginForm.elements.email.value.trim();
  const password = loginForm.elements.password.value;
  authenticate(() => event.submitter?.value === 'create'
    ? accountAuth.createUserWithEmailAndPassword(email,password)
    : accountAuth.signInWithEmailAndPassword(email,password));
};
document.getElementById('google').onclick = () => authenticate(() => accountAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider()));

document.getElementById('reset-password').onclick = async () => {
  const email = loginForm.elements.email;
  if (!email.reportValidity()) return;
  const buttons = loginForm.querySelectorAll('button');
  const status = document.getElementById('status');
  const confirmation = 'If an account exists for that email, you’ll receive a password reset link.';
  buttons.forEach(button => button.disabled = true);
  status.textContent = 'Sending…';
  try {
    await accountAuth.sendPasswordResetEmail(email.value.trim());
    status.textContent = confirmation;
  } catch (error) {
    status.textContent = error.code === 'auth/user-not-found' ? confirmation : 'Could not request a reset link. Please try again.';
  } finally {
    buttons.forEach(button => button.disabled = false);
  }
};
