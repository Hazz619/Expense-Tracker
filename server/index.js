const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

// Stripe configuration
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || 'sk_test_51QxabcMockKey'; // Mock key or environment value
const stripe = require('stripe')(STRIPE_SECRET_KEY);

// Setup RSA Key Pair for secure JWT signing (RS256)
let privateKey, publicKey;
const privateKeyPath = path.join(__dirname, 'private.key');
const publicKeyPath = path.join(__dirname, 'public.key');

try {
    if (fs.existsSync(privateKeyPath) && fs.existsSync(publicKeyPath)) {
        privateKey = fs.readFileSync(privateKeyPath, 'utf8');
        publicKey = fs.readFileSync(publicKeyPath, 'utf8');
        console.log('Loaded existing RSA keypair for license signing.');
    } else {
        console.log('Generating new RSA keypair for cryptographic verification...');
        const { privateKey: priv, publicKey: pub } = crypto.generateKeyPairSync('rsa', {
            modulusLength: 2048,
            publicKeyEncoding: { type: 'spki', format: 'pem' },
            privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
        });
        fs.writeFileSync(privateKeyPath, priv);
        fs.writeFileSync(publicKeyPath, pub);
        privateKey = priv;
        publicKey = pub;
        console.log('RSA keypair successfully generated and saved.');
    }
} catch (err) {
    console.error('Error loading/generating RSA keys', err);
}

// 1. Create Checkout Session supporting Malaysia FPX
app.post('/api/checkout', async (req, res) => {
    const { email, clientUrl } = req.body;

    if (!email) {
        return res.status(400).json({ error: 'Email is required' });
    }

    try {
        // Create Stripe checkout session
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['fpx', 'card'],
            customer_email: email,
            line_items: [{
                price_data: {
                    currency: 'myr',
                    product_data: {
                        name: 'Personal Expense Tracker - Premium License',
                        description: 'Unlocks Subscriptions Manager and History Logs permanently.',
                    },
                    unit_amount: 1900, // RM 19.00 one-time
                },
                quantity: 1,
            }],
            mode: 'payment',
            success_url: `${clientUrl}?payment_success=true&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${clientUrl}?payment_cancelled=true`,
            metadata: { email }
        });

        res.json({ checkoutUrl: session.url });
    } catch (e) {
        console.error("Stripe Session Error", e);
        // Fallback for offline/mock test keys: generate dummy session URL
        if (STRIPE_SECRET_KEY.includes('MockKey')) {
            const mockSessionId = `cs_mock_${Date.now()}`;
            console.log("Mock Mode: Returning mock checkout URL");
            return res.json({ 
                checkoutUrl: `${clientUrl}?payment_success=true&session_id=${mockSessionId}`,
                isMock: true
            });
        }
        res.status(500).json({ error: e.message || 'Failed to create checkout session' });
    }
});

// 2. Verify Session and Issue RS256 Signed JWT License
app.get('/api/verify-session', async (req, res) => {
    const { session_id } = req.query;

    if (!session_id) {
        return res.status(400).json({ error: 'Session ID is required' });
    }

    try {
        let isPaid = false;
        let email = 'user@example.com';

        if (session_id.startsWith('cs_mock_')) {
            // Mock checkout session automatically succeeds
            isPaid = true;
            email = 'mock-premium-user@example.com';
        } else {
            const session = await stripe.checkout.sessions.retrieve(session_id);
            if (session.payment_status === 'paid') {
                isPaid = true;
                email = session.customer_email || session.metadata?.email;
            }
        }

        if (isPaid) {
            // Sign token using RSA Private Key (RS256)
            const token = jwt.sign(
                {
                    email: email,
                    premium: true,
                    session: session_id,
                    issuedAt: new Date().toISOString()
                },
                privateKey,
                { algorithm: 'RS256', expiresIn: '3650d' }
            );

            return res.json({ success: true, token, email });
        } else {
            return res.json({ success: false, error: 'Payment not completed' });
        }
    } catch (e) {
        console.error("Verification failed", e);
        res.status(500).json({ error: e.message || 'Failed to verify session' });
    }
});

// 3. Endpoint to fetch the RSA public key for offline client validation
app.get('/api/public-key', (req, res) => {
    if (!publicKey) {
        return res.status(500).json({ error: 'Public key not available' });
    }
    res.json({ publicKey });
});

// 4. Health Check
app.get('/api/health', (req, res) => {
    res.json({ status: 'running', time: new Date() });
});

app.listen(PORT, () => {
    console.log(`Express server running on http://localhost:${PORT}`);
});
