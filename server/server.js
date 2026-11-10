const WebSocket = require("ws");  //import library
// const wss = new WebSocket.Server({ port: 8080 }); //localhost

const PORT = 8080;
const PAIRING_CODE = process.env.QUICKPING_PAIRING_CODE;

if (!PAIRING_CODE || !/^QP-[A-F0-9]{16}$/.test(PAIRING_CODE)) {
    throw new Error("A valid QUICKPING_PAIRING_CODE must be provided by the host app.");
}

//accepts connection from all network interfaces
const wss = new WebSocket.Server({
    host: "0.0.0.0",
    port: PORT
});


console.log(`QuickPing server running on port ${PORT}`);
console.log("QuickPing pairing code configured for this server session.");

//wait on client
wss.on("connection", (socket) => {
    console.log("New Client connected");

    socket.authenticated = false;
    const recentMessageIds = new Set();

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

        if (
            message.type !== "chat" ||
            typeof message.id !== "string" ||
            message.id.length > 128 ||
            typeof message.text !== "string" ||
            recentMessageIds.has(message.id)
        ) {
            return;
        }

        recentMessageIds.add(message.id);
        if (recentMessageIds.size > 512) {
            recentMessageIds.delete(recentMessageIds.values().next().value);
        }

        console.log("Received a chat message");


        // Relay messages to authenticated peers. The sender displays its own
        // message locally before emitting it to this server.
        wss.clients.forEach((client) => {
            if (client !== socket && client.readyState === WebSocket.OPEN && client.authenticated) {
                client.send(JSON.stringify({
                    type: "chat",
                    id: message.id,
                    text: message.text
                }));
            }
        });
    });

    socket.on("close", () => {
        console.log("Client disconnected");
    });

});

function shutDownServer() {
    console.log("Stopping QuickPing server and disconnecting clients.");

    for (const client of wss.clients) {
        client.close(1001, "Server is shutting down");
    }

    const forceClose = setTimeout(() => {
        for (const client of wss.clients) {
            client.terminate();
        }
    }, 1500);
    forceClose.unref();

    wss.close(() => {
        clearTimeout(forceClose);
        process.exit(0);
    });
}

process.stdin.setEncoding("utf8");
process.stdin.on("data", (data) => {
    if (data.trim() === "stop") {
        shutDownServer();
    }
});
