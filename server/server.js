const WebSocket = require("ws");  //import library
// const wss = new WebSocket.Server({ port: 8080 }); //localhost

//accepts connection from all network interfaces
const wss = new WebSocket.Server({
    host: "0.0.0.0",
    port: 8080
});


console.log("QuickPing server running on port 8080")

//wait on client
wss.on("connection", (socket) => {
    console.log("New Client connected");

    //wait on message
    socket.on("message", (data) => {
        const message = data.toString();

        console.log("Received:", message);

        //send message to all connected clients:
        wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN && client !== socket) {
                client.send(message);
            }
        });
    });

    socket.on("close", () => {
        console.log("Client disconnected");
    });

});