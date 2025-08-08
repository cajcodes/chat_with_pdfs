document.addEventListener('DOMContentLoaded', () => {
    const chatForm = document.getElementById('chatForm');
    const input = document.getElementById('input');
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const chatMessages = document.getElementById('chatMessages');
    const typingIndicator = document.getElementById('typingIndicator');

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
        streamMessage("Hello");
    }

    // Enable drag and drop for file uploads
    uploadArea.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (event) => handleFileUpload(event.target.files[0]));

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
            handleFileUpload(files[0]);
        }
    });

    // Handle chat form submission
    chatForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const userInput = input.value;
        input.value = '';
        displayMessage(userInput, 'user');
        typingIndicator.style.display = 'block'; // Show typing indicator
        streamMessage(userInput);
    });

    // Function to stream message to backend
    async function streamMessage(message) {
        try {
            const response = await fetch('http://127.0.0.1:5000/stream', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                body: JSON.stringify({ data: message })
            });

            const reader = response.body.getReader();
            let assistantMessage = '';

            // Read the stream
            const stream = new ReadableStream({
                start(controller) {
                    function push() {
                        reader.read().then(({ done, value }) => {
                            if (done) {
                                controller.close();
                                typingIndicator.style.display = 'none'; // Hide typing indicator
                                displayMessage(assistantMessage, 'assistant');
                                return;
                            }
                            const text = new TextDecoder().decode(value);
                            assistantMessage += text;
                            controller.enqueue(value);
                            push();
                        });
                    }
                    push();
                }
            });

            // Consume the stream
            await new Response(stream).text();
        } catch (error) {
            console.error('Error streaming message:', error);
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
    function handleFileUpload(file) {
        if (file.type === 'application/pdf') {
            const formData = new FormData();
            formData.append('file', file);

            fetch('http://127.0.0.1:5000/upload_pdf', {
                method: 'POST',
                body: formData,
            }).then(response => response.json())
              .then(data => console.log(data.message))
              .catch(error => console.error('Error uploading file:', error));
        } else {
            console.error('Unsupported file type');
        }
    }

    // Send the initial greeting when the page loads
    sendInitialGreeting();
});
