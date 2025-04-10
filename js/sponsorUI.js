import sponsorManager from './sponsor.js';

class SponsorUI {
    constructor() {
        this.container = null;
        this.form = null;
        this.messageInput = null;
        this.amountInput = null;
        this.submitButton = null;
        this.statusMessage = null;
    }

    createUI() {
        // Create container
        this.container = document.createElement('div');
        this.container.style.position = 'absolute';
        this.container.style.top = '10px';
        this.container.style.right = '10px';
        this.container.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
        this.container.style.padding = '10px';
        this.container.style.borderRadius = '5px';
        this.container.style.color = 'white';
        this.container.style.fontFamily = 'Arial, sans-serif';
        this.container.style.zIndex = '1000';

        // Create form
        this.form = document.createElement('form');
        this.form.style.display = 'flex';
        this.form.style.flexDirection = 'column';
        this.form.style.gap = '10px';

        // Create message input
        const messageLabel = document.createElement('label');
        messageLabel.textContent = 'Sponsor Message:';
        this.messageInput = document.createElement('input');
        this.messageInput.type = 'text';
        this.messageInput.placeholder = 'Enter your message (max 100 chars)';
        this.messageInput.maxLength = 100;
        this.messageInput.style.padding = '5px';

        // Create amount input
        const amountLabel = document.createElement('label');
        amountLabel.textContent = 'Amount (sats):';
        this.amountInput = document.createElement('input');
        this.amountInput.type = 'number';
        this.amountInput.min = '1000';
        this.amountInput.value = '1000';
        this.amountInput.style.padding = '5px';

        // Create submit button
        this.submitButton = document.createElement('button');
        this.submitButton.textContent = 'Become a Sponsor';
        this.submitButton.style.padding = '5px 10px';
        this.submitButton.style.backgroundColor = '#4CAF50';
        this.submitButton.style.color = 'white';
        this.submitButton.style.border = 'none';
        this.submitButton.style.borderRadius = '3px';
        this.submitButton.style.cursor = 'pointer';

        // Create status message
        this.statusMessage = document.createElement('div');
        this.statusMessage.style.marginTop = '10px';
        this.statusMessage.style.color = '#ff4444';

        // Add elements to form
        this.form.appendChild(messageLabel);
        this.form.appendChild(this.messageInput);
        this.form.appendChild(amountLabel);
        this.form.appendChild(this.amountInput);
        this.form.appendChild(this.submitButton);
        this.form.appendChild(this.statusMessage);

        // Add form to container
        this.container.appendChild(this.form);

        // Add container to document
        document.body.appendChild(this.container);

        // Add event listeners
        this.form.addEventListener('submit', this.handleSubmit.bind(this));
    }

    async handleSubmit(event) {
        event.preventDefault();
        
        const message = this.messageInput.value.trim();
        const amount = parseInt(this.amountInput.value);

        if (!message) {
            this.statusMessage.textContent = 'Please enter a message';
            return;
        }

        if (amount < 1000) {
            this.statusMessage.textContent = 'Minimum sponsorship is 1000 sats';
            return;
        }

        this.submitButton.disabled = true;
        this.statusMessage.textContent = 'Processing...';

        try {
            const success = await sponsorManager.handleZap(amount, message);
            if (success) {
                this.statusMessage.textContent = 'Sponsorship successful!';
                this.statusMessage.style.color = '#4CAF50';
                this.messageInput.value = '';
                this.amountInput.value = '1000';
            } else {
                this.statusMessage.textContent = 'Failed to process sponsorship';
                this.statusMessage.style.color = '#ff4444';
            }
        } catch (error) {
            console.error('Sponsorship error:', error);
            this.statusMessage.textContent = 'An error occurred';
            this.statusMessage.style.color = '#ff4444';
        } finally {
            this.submitButton.disabled = false;
        }
    }

    show() {
        if (!this.container) {
            this.createUI();
        }
        this.container.style.display = 'block';
    }

    hide() {
        if (this.container) {
            this.container.style.display = 'none';
        }
    }
}

export default new SponsorUI(); 