#!/bin/bash
echo "Installing Frontend Dependencies..."
npm install

echo "Installing Backend Dependencies..."
cd server
npm install
cd ..

echo "----------------------------------------------------------------"
echo "Setup Complete!"
echo "1. Make sure you have updated .env.local with your Supabase keys."
echo "2. Run the backend: cd server && node index.js"
echo "3. Run the frontend: npm run dev"
echo "----------------------------------------------------------------"
