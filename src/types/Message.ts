export type ChatMessage = {
    id: string;
    text: string;
};

export type MessageEntry = ChatMessage & {
    mine: boolean;
};
