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
    Object.assign(translations.fr, {
        // Auth page
        'Sign in | Save The File': 'Connexion | Save The File',
        'Enter your username and password to access the console.': 'Entrez votre nom d’utilisateur et votre mot de passe pour accéder à la console.',
        'No email verification required. Server capacity is capped at 1000 accounts.': 'Aucune vérification d’e-mail requise. La capacité du serveur est limitée à 1000 comptes.',
        '3-24 characters (letters, numbers, _)': '3-24 caractères (lettres, chiffres, _)',
        'At least 8 characters': 'Au moins 8 caractères',
        // Homepage guest carousel
        'Save The File | Dashboard': 'Save The File | Tableau de bord',
        'Welcome to Save The File': 'Bienvenue sur Save The File',
        'Files with a pulse. And a deadline.': 'Des fichiers vivants. Avec une échéance.',
        'An encrypted dead-drop where files live on a strictly enforced server countdown. Complete the challenge in time to defuse the file, or watch it disappear permanently.': 'Une planque chiffrée où les fichiers vivent sous un compte à rebours strictement appliqué par le serveur. Relevez le défi à temps pour désamorcer le fichier, ou regardez-le disparaître définitivement.',
        '01 / Choose your terms': '01 / Choisissez vos conditions',
        'Lock your payload behind a puzzle.': 'Verrouillez votre fichier derrière une énigme.',
        'Upload any file—it is encrypted before storage. Challenge your recipient to crack a 3-digit combination lock, survive 2048 tile limits, or fulfill custom conditions before deploying.': 'Téléversez n’importe quel fichier — il est chiffré avant stockage. Mettez votre destinataire au défi de craquer un cadenas à 3 chiffres, de survivre aux limites du 2048, ou d’accomplir des conditions personnalisées avant le déploiement.',
        '02 / Pass the deadline': '02 / Battez l’échéance',
        'No pauses. No tab escapes.': 'Aucune pause. Aucune fuite par onglet.',
        'The recipient gets a secure link with a ticking clock controlled directly by the server. Closing the window, refreshing, or putting the phone to sleep will not slow the timer down.': 'Le destinataire reçoit un lien sécurisé avec un compte à rebours contrôlé directement par le serveur. Fermer la fenêtre, rafraîchir ou mettre le téléphone en veille ne ralentira pas le chronomètre.',
        '03 / Defusal or Oblivion': '03 / Désamorçage ou oubli',
        'The recipient wins, or the clock does.': 'Le destinataire gagne, ou l’horloge l’emporte.',
        'If the recipient solves the challenge before zero, the encrypted file is decrypted and unlocked. If time runs out, the server shreds the keys and permanently zeroes out the file.': 'Si le destinataire résout le défi avant zéro, le fichier chiffré est déchiffré et déverrouillé. Si le temps s’épuise, le serveur déchiquette les clés et met définitivement le fichier à zéro.',
        'Ready for your first try?': 'Prêt pour votre premier essai ?',
        'Live Trial Protocol': 'Protocole d’essai en direct',
        'The Main Server has locked a classified congratulatory certificate (PDF) behind a 5-minute countdown. Crack the 3-digit combination before time runs out!': 'Le serveur principal a verrouillé un certificat de félicitations confidentiel (PDF) derrière un compte à rebours de 5 minutes. Craquez la combinaison à 3 chiffres avant la fin du temps !',
        'Take the Trial Challenge ⚡': 'Relevez le défi d’essai ⚡',
        'Already an operative? Log in to your console →': 'Déjà un agent ? Connectez-vous à votre console →',
        'Previous slide': 'Diapositive précédente',
        'Next slide': 'Diapositive suivante',
        // Homepage dashboard
        'Initiator': 'Initiateur',
        'Sent by': 'Envoyé par',
        'Sent by you': 'Envoyé par vous',
        'Defuse challenge (Unlock file)': 'Désamorcer le défi (Déverrouiller le fichier)',
        'Defuse this challenge and unlock the file for the recipient?': 'Désamorcer ce défi et déverrouiller le fichier pour le destinataire ?',
        'Challenge defused! The file is now unlocked for the recipient.': 'Défi désamorcé ! Le fichier est maintenant déverrouillé pour le destinataire.',
        'The challenge could not be defused.': 'Le défi n’a pas pu être désamorcé.',
        'Could not defuse the challenge.': 'Impossible de désamorcer le défi.',
        'Remove file from server': 'Retirer le fichier du serveur',
        'Copied': 'Copié',
        'Not logged in': 'Non connecté',
        'You': 'Vous',
        'Unknown': 'Inconnu',
        'by': 'par',
        'Deploy a file or open a recipient link to begin.': 'Déployez un fichier ou ouvrez un lien de destinataire pour commencer.',
        // Recipient page
        'Save the File | Recipient': 'Save The File | Destinataire',
        'Recipient': 'Destinataire',
        'Open the game in Full screen': 'Ouvrir le jeu en plein écran',
        'The deadline passed before the task was defused. The encrypted payload has been permanently erased.': 'Le délai a expiré avant le désamorçage de la tâche. Le fichier chiffré a été définitivement effacé.',
        'Score awarded': 'Points attribués',
        'No retries left.': 'Plus aucun essai.',
        'The game was not completed in time. The file has been destroyed and the countdown expired.': 'Le jeu n’a pas été terminé à temps. Le fichier a été détruit et le compte à rebours a expiré.',
        'Game failed': 'Échec du jeu',
        'This read-only result link expires in': 'Ce lien de résultat en lecture seule expire dans',
        '. The file itself is no longer available.': '. Le fichier lui-même n’est plus disponible.',
        'Alert : You have': 'Alerte : vous avez',
        'retries to solve this game otherwise no matter the time countdown you lose the file Make it count !': 'essais pour résoudre ce jeu, sinon, peu importe le temps restant, vous perdez le fichier. Comptez bien !',
        'This task link is missing its access token.': 'Ce lien de tâche n’a pas de jeton d’accès.',
        'This task is no longer available.': 'Cette tâche n’est plus disponible.',
        'The game was won, but the task could not be resolved.': 'Le jeu a été gagné, mais la tâche n’a pas pu être résolue.',
        'This task could not be opened.': 'Cette tâche n’a pas pu être ouverte.',
        // File destroyer
        'File Destroyer | Save The File': 'Destructeur de fichiers | Save The File',
        'Local instrument / irreversible': 'Instrument local / irréversible',
        'Load a file into the visual scratchpad, then zero its bytes on disk when you are certain.': 'Chargez un fichier dans la zone de travail, puis mettez ses octets à zéro sur le disque quand vous en êtes certain.',
        // Profile page
        'Profile | Save The File': 'Profil | Save The File',
        'Loading...': 'Chargement...',
        // 404 page
        'Page not found | Save The File': 'Page introuvable | Save The File',
        'Signal lost': 'Signal perdu',
        'Page not found.': 'Page introuvable.',
        'The address you entered does not point to an available page.': 'L’adresse que vous avez saisie ne correspond à aucune page disponible.',
        'Return to homepage': 'Retour à l’accueil',
        'Not found': 'Introuvable',
        'Initiating protocol...': 'Initialisation du protocole...',
        'Could not start trial.': 'Impossible de lancer l’essai.',
        'Trial protocol unavailable. Please try again.': 'Protocole d’essai indisponible. Réessayez.'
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
    Object.assign(translations.de, {
        // Auth page
        'Sign in | Save The File': 'Anmelden | Save The File',
        'Enter your username and password to access the console.': 'Gib deinen Benutzernamen und dein Passwort ein, um die Konsole zu öffnen.',
        'No email verification required. Server capacity is capped at 1000 accounts.': 'Keine E-Mail-Bestätigung nötig. Die Serverkapazität ist auf 1000 Konten begrenzt.',
        '3-24 characters (letters, numbers, _)': '3-24 Zeichen (Buchstaben, Zahlen, _)',
        'At least 8 characters': 'Mindestens 8 Zeichen',
        // Homepage guest carousel
        'Save The File | Dashboard': 'Save The File | Übersicht',
        'Welcome to Save The File': 'Willkommen bei Save The File',
        'Files with a pulse. And a deadline.': 'Dateien mit Puls. Und einer Frist.',
        'An encrypted dead-drop where files live on a strictly enforced server countdown. Complete the challenge in time to defuse the file, or watch it disappear permanently.': 'Ein verschlüsselter Dead-Drop, in dem Dateien unter einem streng überwachten Server-Countdown leben. Meistere die Herausforderung rechtzeitig, um die Datei zu entschärfen – oder siehe zu, wie sie für immer verschwindet.',
        '01 / Choose your terms': '01 / Wähle deine Bedingungen',
        'Lock your payload behind a puzzle.': 'Hinterlege deine Datei hinter einem Rätsel.',
        'Upload any file—it is encrypted before storage. Challenge your recipient to crack a 3-digit combination lock, survive 2048 tile limits, or fulfill custom conditions before deploying.': 'Lade eine beliebige Datei hoch – sie wird vor der Speicherung verschlüsselt. Fordere deinen Empfänger heraus: einen dreistelligen Code knacken, 2048-Kachelgrenzen überstehen oder eigene Bedingungen erfüllen.',
        '02 / Pass the deadline': '02 / Besiege die Frist',
        'No pauses. No tab escapes.': 'Keine Pausen. Kein Tab-Flucht.',
        'The recipient gets a secure link with a ticking clock controlled directly by the server. Closing the window, refreshing, or putting the phone to sleep will not slow the timer down.': 'Der Empfänger erhält einen sicheren Link mit einem direkt vom Server gesteuerten Countdown. Fenster schließen, neu laden oder Handy in den Schlafmodus – nichts verlangsamt die Uhr.',
        '03 / Defusal or Oblivion': '03 / Entschärfung oder Vergessen',
        'The recipient wins, or the clock does.': 'Der Empfänger gewinnt, oder die Uhr.',
        'If the recipient solves the challenge before zero, the encrypted file is decrypted and unlocked. If time runs out, the server shreds the keys and permanently zeroes out the file.': 'Löst der Empfänger die Herausforderung vor Null, wird die verschlüsselte Datei entschlüsselt und freigeschaltet. Läuft die Zeit ab, vernichtet der Server die Schlüssel und überschreibt die Datei dauerhaft.',
        'Ready for your first try?': 'Bereit für deinen ersten Versuch?',
        'Live Trial Protocol': 'Live-Testprotokoll',
        'The Main Server has locked a classified congratulatory certificate (PDF) behind a 5-minute countdown. Crack the 3-digit combination before time runs out!': 'Der Hauptserver hat ein streng geheimes Glückwunsch-Zertifikat (PDF) hinter einem 5-Minuten-Countdown versteckt. Knacke den dreistelligen Code, bevor die Zeit abläuft!',
        'Take the Trial Challenge ⚡': 'Nimm die Testherausforderung an ⚡',
        'Already an operative? Log in to your console →': 'Schon dabei? Melde dich an deiner Konsole an →',
        'Previous slide': 'Vorherige Folie',
        'Next slide': 'Nächste Folie',
        // Homepage dashboard
        'Initiator': 'Auslöser',
        'Sent by': 'Gesendet von',
        'Sent by you': 'Von dir gesendet',
        'Defuse challenge (Unlock file)': 'Herausforderung entschärfen (Datei freischalten)',
        'Defuse this challenge and unlock the file for the recipient?': 'Diese Herausforderung entschärfen und die Datei für den Empfänger freischalten?',
        'Challenge defused! Die Datei ist nun für den Empfänger freigeschaltet.': 'Herausforderung entschärft! Die Datei ist nun für den Empfänger freigeschaltet.',
        'Challenge defused! The file is now unlocked for the recipient.': 'Herausforderung entschärft! Die Datei ist nun für den Empfänger freigeschaltet.',
        'The challenge could not be defused.': 'Die Herausforderung konnte nicht entschärft werden.',
        'Could not defuse the challenge.': 'Herausforderung konnte nicht entschärft werden.',
        'Remove file from server': 'Datei vom Server entfernen',
        'Copied': 'Kopiert',
        'Not logged in': 'Nicht angemeldet',
        'You': 'Du',
        'Unknown': 'Unbekannt',
        'by': 'von',
        'Deploy a file or open a recipient link to begin.': 'Stelle eine Datei bereit oder öffne einen Empfänger-Link, um zu beginnen.',
        // Recipient page
        'Save the File | Recipient': 'Save The File | Empfänger',
        'Recipient': 'Empfänger',
        'Open the game in Full screen': 'Spiel im Vollbild öffnen',
        'The deadline passed before the task was defused. The encrypted payload has been permanently erased.': 'Die Frist lief ab, bevor die Aufgabe entschärft wurde. Die verschlüsselte Datei wurde endgültig gelöscht.',
        'Score awarded': 'Punkte vergeben',
        'No retries left.': 'Keine Versuche mehr.',
        'The game was not completed in time. The file has been destroyed and the countdown expired.': 'Das Spiel wurde nicht rechtzeitig beendet. Die Datei wurde zerstört und der Countdown ist abgelaufen.',
        'Game failed': 'Spiel verloren',
        'This read-only result link expires in': 'Dieser schreibgeschützte Ergebnis-Link läuft ab in',
        '. The file itself is no longer available.': '. Die Datei selbst ist nicht mehr verfügbar.',
        'Alert : You have': 'Warnung: Du hast',
        'retries to solve this game otherwise no matter the time countdown you lose the file Make it count !': 'Versuche, dieses Spiel zu lösen – andernfalls verlierst du unabhängig vom Countdown die Datei. Gib alles!',
        'This task link is missing its access token.': 'Diesem Aufgaben-Link fehlt sein Zugriffstoken.',
        'This task is no longer available.': 'Diese Aufgabe ist nicht mehr verfügbar.',
        'The game was won, but the task could not be resolved.': 'Das Spiel wurde gewonnen, aber die Aufgabe konnte nicht abgeschlossen werden.',
        'This task could not be opened.': 'Diese Aufgabe konnte nicht geöffnet werden.',
        // File destroyer
        'File Destroyer | Save The File': 'Datei-Zerstörer | Save The File',
        'Local instrument / irreversible': 'Lokales Werkzeug / unwiderruflich',
        'Load a file into the visual scratchpad, then zero its bytes on disk when you are certain.': 'Lade eine Datei in die Zeichenfläche und überschreibe ihre Bytes auf der Festplatte, wenn du dir sicher bist.',
        // Profile page
        'Profile | Save The File': 'Profil | Save The File',
        'Loading...': 'Wird geladen...',
        // 404 page
        'Page not found | Save The File': 'Seite nicht gefunden | Save The File',
        'Signal lost': 'Signal verloren',
        'Page not found.': 'Seite nicht gefunden.',
        'The address you entered does not point to an available page.': 'Die eingegebene Adresse führt zu keiner verfügbaren Seite.',
        'Return to homepage': 'Zur Startseite',
        'Not found': 'Nicht gefunden',
        'Initiating protocol...': 'Protokoll wird gestartet...',
        'Could not start trial.': 'Test konnte nicht gestartet werden.',
        'Trial protocol unavailable. Please try again.': 'Testprotokoll nicht verfügbar. Bitte erneut versuchen.'
    });
    Object.assign(translations.de, {
        'Deployed files': 'Bereitgestellte Dateien'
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