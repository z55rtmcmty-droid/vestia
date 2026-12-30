# VESTIA (Firebase)

## Firebase (plan Spark, sin tarjeta)
1. Crea un proyecto y no actives Blaze.
2. Authentication > Sign-in method: activa Correo/contraseña.
3. Crea la base de datos Firestore en modo producción (región europea).
4. Añade una app web y copia sus valores a `.env.local` (plantilla: `.env.example`).
5. Pon el ID del proyecto en `.firebaserc`.

## Fotos (Cloudinary + Cloudflare Workers, ambos plan gratuito)
    cd worker
    npx wrangler login
    npx wrangler secret put CLOUD_NAME
    npx wrangler secret put API_KEY
    npx wrangler secret put API_SECRET
    npx wrangler secret put FIREBASE_API_KEY
    npx wrangler secret put ORIGINS   # https://ID.web.app,https://ID.firebaseapp.com,http://localhost:3000
    npx wrangler deploy
Copia la URL del Worker en `NEXT_PUBLIC_PHOTO_API`.

Privacidad: las fotos son de tipo authenticated y se ven con enlaces que caducan en 1 h. Quien tenga un enlace vigente puede verla.
El límite de 8 MB solo se comprueba en el navegador.

## Probar y publicar
    npm install
    npx tsc --noEmit
    npm run build
    npm run dev
    npx firebase-tools login
    npx firebase-tools deploy --only firestore:rules,hosting

## GitHub
    git init && git add . && git commit -m "VESTIA con Firebase"
Antes del commit, comprueba con `git status` que no aparece `.env.local`.
