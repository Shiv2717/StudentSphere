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
