(function () {
    const supportedLocales = ['en', 'fr', 'de'];
    const translations = {
        fr: {
            'Dashboard': 'Tableau de bord', 'Awaiting files': 'Fichiers attendus', 'Tasks waiting for you': 'Tâches en attente', 'Your deployed clocks': 'Vos comptes à rebours', 'File destroyer': 'Destructeur de fichiers', 'Erase a local file': 'Effacer un fichier local', 'Review profile': 'Voir le profil', 'Log out': 'Se déconnecter', 'Account': 'Compte', 'Keep an eye on the clock.': 'Gardez un œil sur le compte à rebours.', 'Your console is locked.': 'Votre console est verrouillée.', 'Log in or create an account': 'Se connecter ou créer un compte', 'Nothing is waiting here.': 'Rien ne vous attend ici.', 'Create an ultimatum': 'Déployer un fichier', 'Deploy a file': 'Déployer un fichier', 'Score': 'Score', 'Cleared': 'Réussites', 'Late': 'Échecs', 'Identity checkpoint': 'Point de contrôle d’identité', 'Log in': 'Se connecter', 'Create account': 'Créer un compte', 'Welcome back.': 'Bon retour.', 'Username or email': 'Nom d’utilisateur ou e-mail', 'Password': 'Mot de passe', 'Enter the console': 'Entrer dans la console', 'Make an identity.': 'Créer une identité.', 'Email address': 'Adresse e-mail', 'Send verification code': 'Envoyer le code de vérification', 'Verification code': 'Code de vérification', 'Verify email': 'Vérifier l’e-mail', 'Username': 'Nom d’utilisateur', 'Profile picture': 'Photo de profil', 'optional': 'facultatif', 'Create my account': 'Créer mon compte', 'Identity record': 'Fiche d’identité', 'Return to console': 'Retour à la console', 'Back to console': 'Retour à la console', 'File destroyer.': 'Destructeur de fichiers.', 'Select Target File': 'Sélectionner le fichier cible', 'Zero-Out File on Disk': 'Mettre le fichier à zéro sur le disque', 'No file selected': 'Aucun fichier sélectionné', 'Back to launchpad': 'Retour au tableau de bord', 'Host console / secure deployment': 'Console hôte / déploiement sécurisé', 'Set a file on the clock.': 'Mettez un fichier sur le compte à rebours.', 'Choose the file to protect.': 'Choisissez le fichier à protéger.', 'Select your conditions.': 'Sélectionnez vos conditions.', 'How long does the task live?': 'Combien de temps la tâche reste-t-elle active ?', 'Are you ready?': 'Êtes-vous prêt ?', 'Continue': 'Continuer', 'Back': 'Retour', 'Review': 'Vérifier', 'Deploy the file': 'Déployer le fichier', 'Copy recipient link': 'Copier le lien destinataire', 'Live assignment': 'Mission active', 'Opening secure task...': 'Ouverture de la tâche sécurisée...', 'A file has been entrusted to you.': 'Un fichier vous a été confié.', 'Your condition': 'Votre condition', 'Time remaining': 'Temps restant', 'Open the game': 'Ouvrir le jeu', 'Task accomplished.': 'Tâche accomplie.', 'Download the file': 'Télécharger le fichier', 'The file is gone.': 'Le fichier a disparu.', 'Too late': 'Trop tard', 'Aborted': 'Interrompu'
        },
        de: {
            'Dashboard': 'Übersicht', 'Awaiting files': 'Ausstehende Dateien', 'Tasks waiting for you': 'Aufgaben warten auf dich', 'Your deployed clocks': 'Deine gestarteten Countdowns', 'File destroyer': 'Datei-Zerstörer', 'Erase a local file': 'Lokale Datei löschen', 'Review profile': 'Profil ansehen', 'Log out': 'Abmelden', 'Account': 'Konto', 'Keep an eye on the clock.': 'Behalte die Uhr im Blick.', 'Your console is locked.': 'Deine Konsole ist gesperrt.', 'Log in or create an account': 'Anmelden oder Konto erstellen', 'Nothing is waiting here.': 'Hier wartet nichts.', 'Create an ultimatum': 'Datei bereitstellen', 'Deploy a file': 'Datei bereitstellen', 'Score': 'Punktzahl', 'Cleared': 'Gelöst', 'Late': 'Fehlgeschlagen', 'Identity checkpoint': 'Identitätsprüfung', 'Log in': 'Anmelden', 'Create account': 'Konto erstellen', 'Welcome back.': 'Willkommen zurück.', 'Username or email': 'Benutzername oder E-Mail', 'Password': 'Passwort', 'Enter the console': 'Konsole öffnen', 'Make an identity.': 'Identität erstellen.', 'Email address': 'E-Mail-Adresse', 'Send verification code': 'Bestätigungscode senden', 'Verification code': 'Bestätigungscode', 'Verify email': 'E-Mail bestätigen', 'Username': 'Benutzername', 'Profile picture': 'Profilbild', 'optional': 'optional', 'Create my account': 'Konto erstellen', 'Identity record': 'Identitätsnachweis', 'Return to console': 'Zur Konsole', 'Back to console': 'Zur Konsole', 'File destroyer.': 'Datei-Zerstörer.', 'Select Target File': 'Zieldatei auswählen', 'Zero-Out File on Disk': 'Datei auf der Festplatte überschreiben', 'No file selected': 'Keine Datei ausgewählt', 'Back to launchpad': 'Zurück zur Übersicht', 'Host console / secure deployment': 'Host-Konsole / sichere Bereitstellung', 'Set a file on the clock.': 'Setze eine Datei auf den Countdown.', 'Choose the file to protect.': 'Datei zum Schutz auswählen.', 'Select your conditions.': 'Bedingungen auswählen.', 'How long does the task live?': 'Wie lange ist die Aufgabe aktiv?', 'Are you ready?': 'Bist du bereit?', 'Continue': 'Weiter', 'Back': 'Zurück', 'Review': 'Prüfen', 'Deploy the file': 'Datei bereitstellen', 'Copy recipient link': 'Empfänger-Link kopieren', 'Live assignment': 'Aktive Aufgabe', 'Opening secure task...': 'Sichere Aufgabe wird geöffnet...', 'A file has been entrusted to you.': 'Eine Datei wurde dir anvertraut.', 'Your condition': 'Deine Bedingung', 'Time remaining': 'Verbleibende Zeit', 'Open the game': 'Spiel öffnen', 'Task accomplished.': 'Aufgabe geschafft.', 'Download the file': 'Datei herunterladen', 'The file is gone.': 'Die Datei ist verschwunden.', 'Too late': 'Zu spät', 'Aborted': 'Abgebrochen'
        }
    };
    const commonTranslations = {
        fr: {
            'Language': 'Langue', 'Deployed files': 'Fichiers déployés', 'deployed files': 'fichiers déployés', 'Your deployed clocks': 'Vos comptes à rebours', 'Control room /': 'Salle de contrôle /', 'Everything you set in motion.': 'Tout ce que vous avez mis en mouvement.', 'Deploy': 'Déployer', 'DST': 'DST', 'Condition hidden': 'Condition masquée', 'Abort': 'Interrompre', 'Delete': 'Supprimer', 'Close': 'Fermer', 'Challenge details': 'Détails du défi', 'File': 'Fichier', 'Status': 'Statut', 'Condition': 'Condition', 'Combination lock solution': 'Solution du cadenas', 'Share link': 'Lien de partage', 'Copy link': 'Copier le lien', 'Open link': 'Ouvrir le lien', 'Defuse the file': 'Désamorcer le fichier', 'Abort challenge': 'Interrompre le défi', 'Log out of Save The File?': 'Se déconnecter de Save The File ?', 'Give this challenge a title': 'Donnez un titre à ce défi', 'The midnight archive': 'Les archives de minuit', 'Payload': 'Fichier', 'Condition': 'Condition', 'Countdown': 'Compte à rebours', 'Final check': 'Vérification finale', 'Drop a file here or browse': 'Déposez un fichier ici ou parcourez vos fichiers', 'Encrypted before it is stored. Maximum 20 MB.': 'Chiffré avant stockage. 20 Mo maximum.', 'You must set a name to continue': 'Vous devez donner un nom pour continuer', 'Guess the Code': 'Devinez le code', 'The recipient must crack a three-digit code you choose.': 'Le destinataire doit trouver le code à trois chiffres que vous choisissez.', 'Write a condition': 'Écrire une condition', 'Tell the recipient exactly what must happen.': 'Indiquez exactement au destinataire ce qui doit arriver.', 'Secret digit 1': 'Chiffre secret 1', 'Secret digit 2': 'Chiffre secret 2', 'Secret digit 3': 'Chiffre secret 3', 'Your condition for the recipient...': 'Votre condition pour le destinataire...', 'Hours': 'Heures', 'Minutes': 'Minutes', 'The clock starts only when you deploy. Opening the recipient link later will show the same server time remaining.': 'Le compte à rebours démarre au déploiement. Le lien du destinataire affichera ensuite le même temps restant.', 'Deployment live': 'Déploiement actif', 'Your file is on the clock.': 'Votre fichier est lancé.', 'Combination lock solution': 'Solution du cadenas', 'Send this link to the recipient': 'Envoyez ce lien au destinataire', 'Copy recipient link': 'Copier le lien destinataire', 'Defuse the file': 'Désamorcer le fichier', 'Abort challenge': 'Interrompre le défi', 'Uploading: 0%': 'Envoi : 0 %', 'Uploading:': 'Envoi :', 'Uploaded: 100% (Securing file...)': 'Envoyé : 100 % (Sécurisation du fichier...)', 'This task is no longer available.': 'Cette tâche n’est plus disponible.', 'Could not deploy the file.': 'Impossible de déployer le fichier.', 'Network error while uploading.': 'Erreur réseau pendant l’envoi.', 'You are not connected to an account. Please log in to deploy a file.': 'Vous n’êtes pas connecté à un compte. Connectez-vous pour déployer un fichier.', 'Log in': 'Se connecter', 'Link copied': 'Lien copié', 'Abort this challenge? The file will be removed and 15 points will be deducted.': 'Interrompre ce défi ? Le fichier sera supprimé et 15 points seront déduits.', 'The challenge could not be aborted.': 'Impossible d’interrompre le défi.', "You can't defuse your own file": 'Vous ne pouvez pas désamorcer votre propre fichier', 'The file was defused by the recipient.': 'Le fichier a été désamorcé par le destinataire.', 'The deadline passed. The encrypted file has been erased.': 'Le délai est écoulé. Le fichier chiffré a été supprimé.', 'File exceeds the maximum allowed size of 20 MB.': 'Le fichier dépasse la taille maximale autorisée de 20 Mo.'
        },
        de: {
            'Language': 'Sprache', 'Everything you set in motion.': 'Alles, was du in Gang gesetzt hast.', 'Control room /': 'Kontrollraum /', 'Deploy': 'Bereitstellen', 'DST': 'DST', 'Condition hidden': 'Bedingung verborgen', 'Abort': 'Abbrechen', 'Delete': 'Löschen', 'Close': 'Schließen', 'Challenge details': 'Herausforderungs-Details', 'File': 'Datei', 'Status': 'Status', 'Condition': 'Bedingung', 'Combination lock solution': 'Kombinationslösung', 'Share link': 'Freigabelink', 'Copy link': 'Link kopieren', 'Open link': 'Link öffnen', 'Defuse the file': 'Datei entschärfen', 'Abort challenge': 'Herausforderung abbrechen', 'Log out of Save The File?': 'Von Save The File abmelden?', 'Give this challenge a title': 'Gib dieser Herausforderung einen Titel', 'The midnight archive': 'Das Mitternachtsarchiv', 'Payload': 'Datei', 'Final check': 'Letzte Prüfung', 'Drop a file here or browse': 'Datei hier ablegen oder durchsuchen', 'Encrypted before it is stored. Maximum 20 MB.': 'Vor der Speicherung verschlüsselt. Maximal 20 MB.', 'You must set a name to continue': 'Du musst einen Namen festlegen, um fortzufahren', 'Guess the Code': 'Code erraten', 'The recipient must crack a three-digit code you choose.': 'Der Empfänger muss den von dir gewählten dreistelligen Code knacken.', 'Write a condition': 'Bedingung schreiben', 'Tell the recipient exactly what must happen.': 'Sag dem Empfänger genau, was passieren muss.', 'Secret digit 1': 'Geheimziffer 1', 'Secret digit 2': 'Geheimziffer 2', 'Secret digit 3': 'Geheimziffer 3', 'Your condition for the recipient...': 'Deine Bedingung für den Empfänger...', 'Hours': 'Stunden', 'Minutes': 'Minuten', 'The clock starts only when you deploy. Opening the recipient link later will show the same server time remaining.': 'Der Countdown startet erst beim Bereitstellen. Der Empfänger-Link zeigt später dieselbe verbleibende Serverzeit.', 'Deployment live': 'Bereitstellung aktiv', 'Your file is on the clock.': 'Deine Datei läuft im Countdown.', 'Send this link to the recipient': 'Sende diesen Link an den Empfänger', 'Uploading: 0%': 'Upload: 0 %', 'Uploading:': 'Upload:', 'Uploaded: 100% (Securing file...)': 'Hochgeladen: 100 % (Datei wird gesichert...)', 'This task is no longer available.': 'Diese Aufgabe ist nicht mehr verfügbar.', 'Could not deploy the file.': 'Datei konnte nicht bereitgestellt werden.', 'Network error while uploading.': 'Netzwerkfehler beim Upload.', 'You are not connected to an account. Please log in to deploy a file.': 'Du bist nicht angemeldet. Melde dich an, um eine Datei bereitzustellen.', 'Link copied': 'Link kopiert', 'Abort this challenge? The file will be removed and 15 points will be deducted.': 'Diese Herausforderung abbrechen? Die Datei wird entfernt und 15 Punkte werden abgezogen.', 'The challenge could not be aborted.': 'Die Herausforderung konnte nicht abgebrochen werden.', "You can't defuse your own file": 'Du kannst deine eigene Datei nicht entschärfen', 'The file was defused by the recipient.': 'Die Datei wurde vom Empfänger entschärft.', 'The deadline passed. The encrypted file has been erased.': 'Die Frist ist abgelaufen. Die verschlüsselte Datei wurde gelöscht.', 'File exceeds the maximum allowed size of 20 MB.': 'Die Datei überschreitet die maximale Größe von 20 MB.'
        }
    };
    Object.keys(commonTranslations).forEach((language) => Object.assign(translations[language], commonTranslations[language]));
    Object.assign(translations.fr, {
        'Settings': 'Paramètres', 'Portals and feedback': 'Portails et retours', 'Choose a portal': 'Choisir un portail', 'Available': 'Disponible', 'Unavailable, contact the administrator': 'Indisponible, contactez l’administrateur', 'Coming soon': 'Bientôt disponible', 'Send feedback': 'Envoyer un retour', 'Your feedback': 'Votre retour', 'Save feedback': 'Enregistrer le retour', 'Feedback saved': 'Retour enregistré', 'Feedback could not be saved': 'Impossible d’enregistrer le retour', 'Thanks for your feedback we will consider it !': 'Merci pour votre retour, nous allons l’étudier !', 'Name': 'Nom', 'Email': 'E-mail'
    });
    Object.assign(translations.de, {
        'Settings': 'Einstellungen', 'Portals and feedback': 'Portale und Feedback', 'Choose a portal': 'Portal auswählen', 'Available': 'Verfügbar', 'Unavailable, contact the administrator': 'Nicht verfügbar, Administrator kontaktieren', 'Coming soon': 'Demnächst verfügbar', 'Send feedback': 'Feedback senden', 'Your feedback': 'Dein Feedback', 'Save feedback': 'Feedback speichern', 'Feedback saved': 'Feedback gespeichert', 'Feedback could not be saved': 'Feedback konnte nicht gespeichert werden', 'Thanks for your feedback we will consider it !': 'Danke für dein Feedback, wir werden es berücksichtigen!', 'Name': 'Name', 'Email': 'E-Mail'
    });
    Object.assign(translations.fr, {
        'Connection to server lost. Try reloading the page.': 'Connexion au serveur perdue. Essayez de recharger la page.',
        'Speed of receiving': 'Vitesse de réception',
        'Speed of transmission': 'Vitesse de transmission',
        'Network speed': 'Vitesse du réseau',
        'Back online': 'Connexion rétablie',
        'Connection offline': 'Connexion hors ligne',
        'Select an image file to load it into the canvas': 'Sélectionnez une image à charger dans la zone de travail',
        'Your browser does not support local file writing. Please use Chrome, Edge, or Brave.': 'Votre navigateur ne prend pas en charge l’écriture de fichiers locaux. Utilisez Chrome, Edge ou Brave.',
        'Loaded': 'Chargé',
        'WARNING: This will permanently overwrite': 'ATTENTION : ceci écrasera définitivement',
        'with 0x00 bytes on your hard drive. Continue?': 'avec des octets 0x00 sur votre disque dur. Continuer ?',
        'Your destroy allowance is unavailable.': 'Votre quota de destruction est indisponible.',
        'Overwriting disk bytes...': 'Écrasement des octets du disque...',
        'STATUS: File zero-filled successfully!': 'STATUT : fichier rempli de zéros avec succès !',
        'SUCCESS': 'SUCCÈS',
        'has been permanently corrupted/zeroed out on your drive.': 'a été définitivement corrompu et rempli de zéros sur votre disque.',
        'Failed to overwrite file: Permission denied or file in use.': 'Échec de l’écrasement : permission refusée ou fichier utilisé.',
        'Error zeroing file.': 'Erreur lors de la mise à zéro du fichier.'
    });
    Object.assign(translations.de, {
        'Connection to server lost. Try reloading the page.': 'Verbindung zum Server verloren. Lade die Seite neu.',
        'Speed of receiving': 'Empfangsgeschwindigkeit',
        'Speed of transmission': 'Übertragungsgeschwindigkeit',
        'Network speed': 'Netzwerkgeschwindigkeit',
        'Back online': 'Wieder online',
        'Connection offline': 'Verbindung offline',
        'Select an image file to load it into the canvas': 'Wähle eine Bilddatei zum Laden in die Zeichenfläche',
        'Your browser does not support local file writing. Please use Chrome, Edge, or Brave.': 'Dein Browser unterstützt das Schreiben lokaler Dateien nicht. Verwende Chrome, Edge oder Brave.',
        'Loaded': 'Geladen',
        'WARNING: This will permanently overwrite': 'WARNUNG: Dies überschreibt dauerhaft',
        'with 0x00 bytes on your hard drive. Continue?': 'mit 0x00-Bytes auf deiner Festplatte. Fortfahren?',
        'Your destroy allowance is unavailable.': 'Dein Zerstörungskontingent ist nicht verfügbar.',
        'Overwriting disk bytes...': 'Festplattenbytes werden überschrieben...',
        'STATUS: File zero-filled successfully!': 'STATUS: Datei erfolgreich mit Nullen gefüllt!',
        'SUCCESS': 'ERFOLG',
        'has been permanently corrupted/zeroed out on your drive.': 'wurde dauerhaft beschädigt und mit Nullen überschrieben.',
        'Failed to overwrite file: Permission denied or file in use.': 'Überschreiben fehlgeschlagen: Zugriff verweigert oder Datei wird verwendet.',
        'Error zeroing file.': 'Fehler beim Überschreiben der Datei.'
    });
    Object.assign(translations.fr, {
        'Save the File | Host': 'Save the File | Hôte',
        'Upload a file, choose the challenge, and hand someone a deadline they cannot pause.': 'Téléversez un fichier, choisissez le défi et imposez à quelqu’un une échéance qu’il ne pourra pas suspendre.',
        'Choose the file to protect.': 'Choisissez le fichier à protéger.',
        'The recipient must crack a three-digit code you choose.': 'Le destinataire doit trouver le code à trois chiffres que vous choisissez.',
        'Guess the Code: crack the three-digit lock.': 'Devinez le code : trouvez le code à trois chiffres.',
        'Select your conditions.': 'Sélectionnez vos conditions.',
        'How long does the task live?': 'Combien de temps la tâche reste-t-elle active ?',
        'Are you ready?': 'Êtes-vous prêt ?',
        'Save the File | Recipient': 'Save the File | Destinataire',
        'A file has been entrusted to you': 'Un fichier vous a été confié',
        'A file has been entrusted to you.': 'Un fichier vous a été confié.',
        "You have received the file, but you have to complete the host's task before the time runs out. Otherwise, the file will be permanently lost.": 'Vous avez reçu le fichier, mais vous devez accomplir la tâche de l’hôte avant la fin du délai. Sinon, le fichier sera définitivement perdu.',
        'But are you worth it?': 'Mais en êtes-vous digne ?',
        'Countdown is server-controlled': 'Le compte à rebours est contrôlé par le serveur',
        'Defused by': 'Désamorcé par',
        'Download the file': 'Télécharger le fichier',
        'None': 'Aucun',
        'Title': 'Titre'
    });
    Object.assign(translations.de, {
        'Save the File | Host': 'Save the File | Host',
        'Upload a file, choose the challenge, and hand someone a deadline they cannot pause.': 'Lade eine Datei hoch, wähle die Herausforderung und setze jemandem eine Frist, die nicht pausiert werden kann.',
        'Choose the file to protect.': 'Wähle die zu schützende Datei.',
        'The recipient must crack a three-digit code you choose.': 'Der Empfänger muss den von dir gewählten dreistelligen Code knacken.',
        'Guess the Code: crack the three-digit lock.': 'Code erraten: Knacke das dreistellige Schloss.',
        'Select your conditions.': 'Wähle deine Bedingungen.',
        'How long does the task live?': 'Wie lange ist die Aufgabe aktiv?',
        'Are you ready?': 'Bist du bereit?',
        'Save the File | Recipient': 'Save the File | Empfänger',
        'A file has been entrusted to you': 'Eine Datei wurde dir anvertraut',
        'A file has been entrusted to you.': 'Eine Datei wurde dir anvertraut.',
        "You have received the file, but you have to complete the host's task before the time runs out. Otherwise, the file will be permanently lost.": 'Du hast die Datei erhalten, musst aber die Aufgabe des Hosts vor Ablauf der Zeit erfüllen. Andernfalls geht die Datei dauerhaft verloren.',
        'But are you worth it?': 'Bist du es wert?',
        'Countdown is server-controlled': 'Der Countdown wird vom Server gesteuert',
        'Defused by': 'Entschärft von',
        'Download the file': 'Datei herunterladen',
        'None': 'Keine',
        'Title': 'Titel'
    });
    const locale = supportedLocales.includes(window.APP_LOCALE) ? window.APP_LOCALE : 'en';
    const dictionary = translations[locale] || {};
    function t(value) { return dictionary[value] || value; }
    function localizedPath(value) {
        if (!value || !value.startsWith('/') || value.startsWith('/api/') || value.startsWith('/connection.') || value.startsWith('/locale.')) return value;
        if (supportedLocales.some((item) => value === `/${item}` || value.startsWith(`/${item}/`))) return value;
        return `/${locale}${value}`;
    }
    function applyTranslations() {
        document.documentElement.lang = locale;
        document.title = t(document.title);
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const textNodes = [];
        while (walker.nextNode()) textNodes.push(walker.currentNode);
        textNodes.forEach((node) => {
            const value = node.nodeValue.trim();
            if (value && !node.parentElement.closest('script, style, select, option')) node.nodeValue = node.nodeValue.replace(value, t(value));
        });
        document.querySelectorAll('body *').forEach((element) => {
            ['title', 'placeholder', 'aria-label'].forEach((attribute) => {
                if (element.hasAttribute(attribute)) element.setAttribute(attribute, t(element.getAttribute(attribute)));
            });
        });
        document.querySelectorAll('a[href^="/"]').forEach((link) => { link.href = localizedPath(link.getAttribute('href')); });
        const picker = document.createElement('label');
        picker.className = 'locale-picker';
        picker.innerHTML = `<span>${t('Language')}</span><select aria-label="${t('Language')}"><option value="en">EN</option><option value="fr">FR</option><option value="de">DE</option></select>`;
        picker.querySelector('select').value = locale;
        picker.querySelector('select').addEventListener('change', (event) => {
            const pagePath = location.pathname.replace(/^\/(en|fr|de)(?=\/|$)/, '') || '/';
            location.href = `/${event.target.value}${pagePath}${location.search}`;
        });
        document.body.appendChild(picker);
    }
    window.APP_LOCALE = locale;
    window.t = t;
    window.localizedPath = localizedPath;
    window.addEventListener('DOMContentLoaded', applyTranslations);
}());