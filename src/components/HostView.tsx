type HostViewProps = {
    hostIpAddress: string;
    pairingCode: string;
    error: string;
    isServerBusy: boolean;
    isConnecting: boolean;
    isAuthenticated: boolean;
    isConnectedToHostedServer: boolean;
    isConnectionDisabled: boolean;
    isChatWindowOpen: boolean;
    serverRunning: boolean;
    serverStarting: boolean;
    serverStopping: boolean;
    onBack: () => void;
    onStartServer: () => void;
    onStopServer: () => void;
    onConnectToHostedServer: () => void;
    onDisconnect: () => void;
};

function HostView({
    hostIpAddress,
    pairingCode,
    error,
    isServerBusy,
    isConnecting,
    isAuthenticated,
    isConnectedToHostedServer,
    isConnectionDisabled,
    isChatWindowOpen,
    serverRunning,
    serverStarting,
    serverStopping,
    onBack,
    onStartServer,
    onStopServer,
    onConnectToHostedServer,
    onDisconnect,
}: HostViewProps) {
    return (
        <>
            <button
                type="button"
                className="back-button"
                onClick={onBack}
                disabled={serverRunning || serverStarting || serverStopping || isAuthenticated}
            >
                Connect to another laptop
            </button>
            {serverRunning && (
                <p className="host-help" role="status">
                    Stop your server before connecting to another laptop.
                </p>
            )}

            <div className="host-connection-input">
                <div className="server-address-input">
                    <span className="setting-label">Server address</span>
                    <span className="setting-value">{hostIpAddress || "Server not running"}</span>
                </div>
                <div className="pairing-code-input">
                    <span className="setting-label">Pairing code</span>
                    <span className="setting-value">{pairingCode || "Generated when server starts"}</span>
                </div>
                <p className="host-help">
                    Share this IP and pairing code with other laptops on the same network.
                </p>
                {error && <p className="host-error" role="alert">{error}</p>}

                <div className="host-actions">
                    <button
                        type="button"
                        onClick={onStartServer}
                        disabled={isServerBusy || isConnecting || serverRunning || isAuthenticated || isChatWindowOpen}
                    >
                        {serverStarting ? "Starting..." : serverRunning ? "Server running" : "Start server and connect"}
                    </button>
                    <button
                        type="button"
                        onClick={onStopServer}
                        disabled={isServerBusy || !serverRunning}
                    >
                        {serverStopping ? "Stopping..." : "Stop server"}
                    </button>
                </div>

                {serverRunning && !isAuthenticated && (
                    <button
                        type="button"
                        onClick={onConnectToHostedServer}
                        disabled={isServerBusy || isConnectionDisabled}
                    >
                        Connect to my server
                    </button>
                )}
                {isAuthenticated && isConnectedToHostedServer && (
                    <button type="button" onClick={onDisconnect}>
                        Disconnect
                    </button>
                )}
            </div>
        </>
    );
}

export default HostView;
