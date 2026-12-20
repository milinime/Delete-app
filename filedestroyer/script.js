        const selectBtn = document.getElementById('select-btn');
        const wipeBtn = document.getElementById('wipe-btn');
        const statusText = document.getElementById('status');
        const canvas = document.getElementById('canvas');
        const ctx = canvas.getContext('2d');
        let fileHandle = null;
        let selectedFile = null;
        let isDrawing = false;
        // Draw initial placeholder screen
        ctx.fillStyle = '#1e1e1e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#666';
        ctx.font = '18px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(t('Select an image file to load it into the canvas'), canvas.width / 2, canvas.height / 2);
        // 1. SELECT FILE USING FILE SYSTEM ACCESS API
        selectBtn.addEventListener('click', async () => {
            try {
                if (!('showOpenFilePicker' in window)) {
                    alert(t('Your browser does not support local file writing. Please use Chrome, Edge, or Brave.'));
                    return;
                }
                [fileHandle] = await window.showOpenFilePicker();
                selectedFile = await fileHandle.getFile();
                statusText.innerText = `${t('Loaded')}: ${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`;
               
                // If it's an image, render it onto the canvas to scratch over
                if (selectedFile.type.startsWith('image/')) {
                    const img = new Image();
                    img.src = URL.createObjectURL(selectedFile);
                    img.onload = () => {
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    };
                } else {
                    // For non-images, render a visual placeholder
                    ctx.fillStyle = '#2d2d2d';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.fillStyle = '#00ff66';
                    ctx.font = '22px monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText(`[${t('File').toUpperCase()}: ${selectedFile.name}]`, canvas.width / 2, canvas.height / 2 - 10);
                    ctx.fillStyle = '#888';
                    ctx.font = '14px monospace';
                    ctx.fillText(`${selectedFile.size} ${t('Bytes Loaded')}`, canvas.width / 2, canvas.height / 2 + 20);
                }
                wipeBtn.disabled = false;
                wipeBtn.style.backgroundColor = '#ff3e3e';
            } catch (err) {
                console.log('Selection cancelled or failed:', err);
            }
        });
        // 2. VISUAL SCRATCH-OFF LOGIC
        canvas.addEventListener('mousedown', () => isDrawing = true);
        canvas.addEventListener('mouseup', () => isDrawing = false);
        canvas.addEventListener('mouseleave', () => isDrawing = false);
        canvas.addEventListener('mousemove', (e) => {
            if (!isDrawing) return;
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            // Draw visual "scratches" (overwrites canvas pixels with static/darkness)
            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.arc(x, y, 20, 0, Math.PI * 2);
            ctx.fill();
            // Add static particles for texture
            for (let i = 0; i < 8; i++) {
                const px = x + (Math.random() * 30 - 15);
                const py = y + (Math.random() * 30 - 15);
                ctx.fillStyle = Math.random() > 0.5 ? '#ff3e3e' : '#555555';
                ctx.fillRect(px, py, 3, 3);
            }
        });
        // 3. HARDWARE ZERO-FILL OVERWRITE LOGIC
        wipeBtn.addEventListener('click', async () => {
            if (!fileHandle) return;
            const confirmWipe = confirm(`${t('WARNING: This will permanently overwrite')} "${selectedFile.name}" ${t('with 0x00 bytes on your hard drive. Continue?')}`);
            if (!confirmWipe) return;
            try {
                const allowance = await fetch('/api/user/destroy', { method: 'POST' });
                if (!allowance.ok) {
                    const result = await allowance.json();
                    alert(result.error || t('Your destroy allowance is unavailable.'));
                    return;
                }
                statusText.innerText = t('Overwriting disk bytes...');
               
                // Request write access stream directly to disk
                const writable = await fileHandle.createWritable();
               
                // Create an empty byte buffer of zeroes matching original file size
                const zeroBuffer = new Uint8Array(selectedFile.size);
               
                // Overwrite the file and lock the stream
                await writable.write(zeroBuffer);
                await writable.close();
                statusText.innerText = t('STATUS: File zero-filled successfully!');
                alert(`${t('SUCCESS')}: ${selectedFile.name} ${t('has been permanently corrupted/zeroed out on your drive.')}`);
            } catch (err) {
                console.error(err);
                alert(t('Failed to overwrite file: Permission denied or file in use.'));
                statusText.innerText = t('Error zeroing file.');
            }
        });