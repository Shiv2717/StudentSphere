const loginForm = document.getElementById('signin');
async function authenticate(action) {
  const buttons = document.querySelectorAll('#signin button, #google');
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
document.getElementById('google').onclick = () => {
  if (location.hostname === '127.0.0.1' || location.hostname === '[::1]') {
    const url = new URL(location.href);
    url.hostname = 'localhost';
    url.searchParams.set('google', '1');
    location.assign(url);
    return;
  }
  authenticate(() => accountAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider()));
};

if (location.hostname === 'localhost' && new URLSearchParams(location.search).has('google')) {
  document.getElementById('status').textContent = 'This address supports Google sign-in. Select Continue with Google to open the account chooser.';
  document.getElementById('google').focus();
}

document.getElementById('reset-password').onclick = async () => {
  const email = loginForm.elements.email;
  if (!email.reportValidity()) return;
  const buttons = document.querySelectorAll('#signin button, #google');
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
