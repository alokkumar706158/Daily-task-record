const loginTab = document.getElementById('loginTab');
const signupTab = document.getElementById('signupTab');
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');
const googleAuthBtn = document.getElementById('googleAuth');
const authMessage = document.getElementById('authMessage');

// Tab Switching
loginTab?.addEventListener('click', () => {
    loginTab.classList.add('active');
    signupTab.classList.remove('active');
    loginForm.classList.add('active');
    signupForm.classList.remove('active');
});

signupTab?.addEventListener('click', () => {
    signupTab.classList.add('active');
    loginTab.classList.remove('active');
    signupForm.classList.add('active');
    loginForm.classList.remove('active');
});

// Helper to show messages
function showMessage(msg, isError = false) {
    if (authMessage) {
        authMessage.textContent = msg;
        authMessage.className = `auth-message ${isError ? 'error' : 'success'}`;
    }
}

// UI Elements for OTP
const signupFields = document.getElementById('signupFields');
const otpSection = document.getElementById('otpSection');
const verifyOtpBtn = document.getElementById('verifyOtpBtn');
const backToSignupBtn = document.getElementById('backToSignupBtn');
let pendingSignupEmail = '';

// Supabase Email Signup
signupForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;

    const { data, error } = await window.supabaseClient.auth.signUp({
        email,
        password,
    });

    if (error) {
        showMessage(error.message, true);
    } else {
        pendingSignupEmail = email;
        if (signupFields && otpSection) {
            signupFields.style.display = 'none';
            otpSection.style.display = 'block';
        }
        showMessage('Verification code sent to your email.');
    }
});

verifyOtpBtn?.addEventListener('click', async () => {
    const token = document.getElementById('otpToken').value;
    if (!token) {
        showMessage('Please enter the OTP.', true);
        return;
    }

    const { data, error } = await window.supabaseClient.auth.verifyOtp({
        email: pendingSignupEmail,
        token: token,
        type: 'signup'
    });

    if (error) {
        showMessage(error.message, true);
    } else {
        showMessage('OTP verified successfully!');
        window.location.href = '/home';
    }
});

backToSignupBtn?.addEventListener('click', () => {
    if (signupFields && otpSection) {
        otpSection.style.display = 'none';
        signupFields.style.display = 'block';
    }
});

// Supabase Email Login
loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    const { data, error } = await window.supabaseClient.auth.signInWithPassword({
        email,
        password,
    });

    if (error) {
        showMessage(error.message, true);
    } else {
        window.location.href = '/home';
    }
});

// Supabase Google Login
googleAuthBtn?.addEventListener('click', async () => {
    const { data, error } = await window.supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: window.location.origin + '/home'
        }
    });

    if (error) showMessage(error.message, true);
});

// Check Session and Redirect
window.supabaseClient.auth.onAuthStateChange((event, session) => {
    if (session && window.location.pathname === '/') {
        window.location.href = '/home';
    }
});

// Initial check for session
async function checkInitialSession() {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (session && window.location.pathname === '/') {
        window.location.href = '/home';
    }
}
checkInitialSession();
