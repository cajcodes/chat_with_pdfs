document.addEventListener('DOMContentLoaded', () => {
    const chatForm = document.getElementById('chatForm');
    const input = document.getElementById('input');
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const chatMessages = document.getElementById('chatMessages');
    const typingIndicator = document.getElementById('typingIndicator');
    const uploadIndicator = document.createElement('div');
    uploadIndicator.id = 'uploadIndicator';
    uploadIndicator.style.display = 'none';
    uploadIndicator.textContent = 'Uploading...';
    document.body.appendChild(uploadIndicator);

    // Ensure marked is loaded
    if (typeof marked === 'undefined') {
        console.error('marked.js library is not loaded.');
    }

    // Initialize emoji and markdown support
    function renderText(text) {
        try {
            const markdownHtml = window.marked ? window.marked.parse(text) : text;
            return window.twemoji.parse(markdownHtml);
        } catch (error) {
            console.error('Error rendering text:', error);
            return text;
        }
    }

    // Send initial greeting message
    function sendInitialGreeting() {
        typingIndicator.style.display = 'block'; // Show typing indicator
        sendMessage("Hello");
    }

    // Enable drag and drop for file uploads
    uploadArea.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (event) => handleFileUpload(event.target.files));

    uploadArea.addEventListener('dragover', (event) => {
        event.preventDefault();
        uploadArea.classList.add('hover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('hover');
    });

    uploadArea.addEventListener('drop', (event) => {
        event.preventDefault();
        uploadArea.classList.remove('hover');
        const files = event.dataTransfer.files;
        if (files.length) {
            handleFileUpload(files);
        }
    });

    // Handle chat form submission
    chatForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const userInput = input.value;
        input.value = '';
        displayMessage(userInput, 'user');
        typingIndicator.style.display = 'block'; // Show typing indicator
        sendMessage(userInput);
    });

    // Function to send message to backend
    async function sendMessage(message) {
        try {
            const response = await fetch('http://127.0.0.1:5000/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                body: JSON.stringify({ input: message })
            });

            const data = await response.json();
            typingIndicator.style.display = 'none'; // Hide typing indicator
            displayMessage(data.response, 'assistant');
        } catch (error) {
            console.error('Error sending message:', error);
            typingIndicator.style.display = 'none'; // Hide typing indicator on error
        }
    }

    // Function to display messages in the chat window
    function displayMessage(message, role) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ' + role;
        messageDiv.innerHTML = renderText(message);
        chatMessages.appendChild(messageDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // Function to handle file upload
    function handleFileUpload(files) {
        const formData = new FormData();
        Array.from(files).forEach((file, index) => {
            if (file.type === 'application/pdf') {
                formData.append(`file${index + 1}`, file);
            } else {
                console.error(`Unsupported file type: ${file.name}`);
            }
        });

        // Show upload indicator
        uploadIndicator.style.display = 'block';

        fetch('http://127.0.0.1:5000/upload_pdf', {
            method: 'POST',
            headers: {
                'Access-Control-Allow-Origin': '*'
            },
            body: formData
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => {
            console.log(data.messages);
            displayUploadConfirmation(data.messages);
        })
        .catch(error => {
            console.error('Error uploading files:', error);
            displayUploadError(error.message);
        })
        .finally(() => {
            // Hide upload indicator
            uploadIndicator.style.display = 'none';
        });
    }

    // Function to display upload confirmation
    function displayUploadConfirmation(messages) {
        messages.forEach(msg => {
            const confirmationDiv = document.createElement('div');
            confirmationDiv.className = 'upload-confirmation';
            confirmationDiv.textContent = msg.message;
            chatMessages.appendChild(confirmationDiv);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        });
    }

    // Function to display upload error
    function displayUploadError(errorMessage) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'upload-error';
        errorDiv.textContent = `Error: ${errorMessage}`;
        chatMessages.appendChild(errorDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // Send the initial greeting when the page loads
    sendInitialGreeting();
});
