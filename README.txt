BUBTDC ANALYTICS UPDATE

These are the four updated full files based on the website ZIP supplied in this conversation.

HOW TO APPLY:
1. Make a backup of your current four files.
2. Extract this ZIP.
3. Copy these four files into the ROOT of your existing BUBTDC website repository and replace the old versions:
   - index.html
   - style.css
   - script-admin-pro-layout.js
   - script-firebase-portal.js
4. Keep the existing assets folder, Firebase configuration, Functions and all other project files unchanged.
5. Commit the four changed files to the main branch and let Vercel deploy.

The update retains the existing Firebase analytics IDs and live renderAnalytics() data flow. Rejected Applications is the only new metric and uses the already-calculated rejected count.
