const WebSocket = require("ws");  //import library
// const wss = new WebSocket.Server({ port: 8080 }); //localhost

const PORT = 8080;
const PAIRING_CODE = "QP-4829";

//accepts connection from all network interfaces
const wss = new WebSocket.Server({
    host: "0.0.0.0",
    port: PORT
});


console.log(`QuickPing server running on port ${PORT}`);
console.log(`Pairing code: ${PAIRING_CODE}`);

//wait on client
wss.on("connection", (socket) => {
    console.log("New Client connected");

    socket.authenticated = false;

    //wait on message
    socket.on("message", (data) => {
        let message;

        try {
            message = JSON.parse(data.toString());
        } catch {
            return;
        }

        if (message.type === "auth") {
            if (message.code === PAIRING_CODE) {
                socket.authenticated = true;
                socket.send(JSON.stringify({
                    type: "auth",
                    success: true
                }));
                console.log("Client authenticated")
            } else {
                socket.send(JSON.stringify({
                    type: "auth",
                    success: false
                }));
                socket.close();
            }
            return;
        }
        //Only authenticated clients may send messages
        if (!socket.authenticated) return;

        if (message.type === "chat") {
            console.log("Received: ", message.text);
        }


        //send message to every authenticated client, including the sender so
        //the current device can immediately display its own message.
        wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN && client.authenticated) {
                client.send(JSON.stringify({
                    type: "chat",
                    text: message.text
                }));
            }
        });
    });

    socket.on("close", () => {
        console.log("Client disconnected");
    });

});