# Event Cards & WhatsApp Contact Update

- Public Upcoming/Past event cards now use a wide 16:9 cover image, a clear status label, title, short description, separate date/time and venue rows, and a simple View details action.
- Card layout is three columns on desktop, two on medium screens, and one on small screens.
- The Facebook Messenger floating shortcut and Contact-section Messenger card were replaced with WhatsApp contact actions.
- Authorized administrators can update the WhatsApp destination in Admin Dashboard → Website Control Center → WhatsApp Contact URL.
- The same WhatsApp URL powers both the floating shortcut and Contact-section community link. It is validated as HTTPS, saved with the existing website settings, and published through the public `publicSiteData/home` projection.
- The initial destination is the generic WhatsApp website (`https://www.whatsapp.com/`). Replace it with the club's actual `https://wa.me/...` direct-chat URL or `https://chat.whatsapp.com/...` group invite URL in the Admin Dashboard.
