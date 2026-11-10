type ConnectViewProps = {
    serverAddress: string;
    pairingCode: string;
    onServerAddressChange: (value: string) => void;
    onPairingCodeChange: (value: string) => void;
    isConnecting: boolean;
    isAuthenticated: boolean;
    isDisabled: boolean;
    serverRunning: boolean;
    chatWindowOpen: boolean;
    onConnect: () => void;
    onDisconnect: () => void;
    onHost: () => void;
};

function ConnectView({
    serverAddress,
    pairingCode,
    onServerAddressChange,
    onPairingCodeChange,
    isConnecting,
    isAuthenticated,
    isDisabled,
    serverRunning,
    chatWindowOpen,
    onConnect,
    onDisconnect,
    onHost,
}: ConnectViewProps) {
    return (
        <>
            <div className="connection-input">
                <div className="server-address-input">
                    <label htmlFor="ip-input">Server address</label>
                    <input
                        id="ip-input"
                        value={serverAddress}
                        onChange={(event) => onServerAddressChange(event.currentTarget.value)}
                        placeholder="Enter the other laptop's IP address"
                        disabled={isDisabled || serverRunning}
                    />
                </div>
                <div className="pairing-code-input">
                    <label htmlFor="connection-settings">Pairing code</label>
                    <input
                        id="connection-settings"
                        value={pairingCode}
                        onChange={(event) => onPairingCodeChange(event.currentTarget.value)}
                        placeholder="Enter pairing code"
                        disabled={isDisabled || serverRunning}
                    />
                </div>
                <button
                    type="button"
                    onClick={isAuthenticated ? onDisconnect : onConnect}
                    disabled={isConnecting || (!isAuthenticated && (isDisabled || serverRunning))}
                >
                    {isConnecting ? "Connecting..." : isAuthenticated ? "Disconnect" : "Connect"}
                </button>
            </div>

            {serverRunning && (
                <p className="host-help" role="status">
                    Stop your hosted server before connecting to another laptop.
                </p>
            )}
            {!serverRunning && (
                <button
                    type="button"
                    onClick={onHost}
                    disabled={isAuthenticated || isConnecting || chatWindowOpen}
                >
                    Host a connection
                </button>
            )}
        </>
    );
}

export default ConnectView;
