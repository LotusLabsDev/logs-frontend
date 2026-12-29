import { Check, Copy, ExternalLink, MessageCircleX, X } from "lucide-react";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "react-query";
import styled from "styled-components";
import { store } from "../store";
import { ActionPill } from "./ActionPill";

const twitchChat = "https://www.twitch.tv/popout/lotuslabsdev/chat?popout=";
const easeOut = "cubic-bezier(0.23, 1, 0.32, 1)";

export function Optout() {
    const { state, setShowOptout } = useContext(store);

    const handleClick = () => {
        setShowOptout(!state.showOptout);
    }

    return (
        <ActionPill
            icon={<MessageCircleX strokeWidth={2} aria-hidden="true" />}
            active={state.showOptout}
            onClick={handleClick}
        >
            Opt out
        </ActionPill>
    );
}

const Overlay = styled.div`
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    grid-template-columns: minmax(0, 1fr);
    padding: 1.25rem;
    background: rgba(28, 6, 14, 0.5);
    backdrop-filter: blur(14px);
    animation: tos-fade 0.22s ${easeOut};

    @keyframes tos-fade {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    @media (prefers-reduced-motion: reduce) {
        animation-duration: 0.16s;
    }
`;

const Dialog = styled.div`
    box-sizing: border-box;
    width: min(100%, 27rem);
    min-width: 0;
    max-height: calc(100dvh - 2.5rem);
    overflow-y: auto;
    border-radius: 32px;
    background: #1f171b;
    padding: 20px;
    text-align: left;
    animation: tos-in 0.28s ${easeOut};

    @keyframes tos-in {
        from {
            opacity: 0;
            transform: scale(0.96);
        }
        to {
            opacity: 1;
            transform: scale(1);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        animation: tos-fade 0.16s ${easeOut};
    }
`;

const DialogHeader = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 12px;
`;

const DialogTitle = styled.h2`
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    color: #f4f4ff;
    line-height: 1.25;
`;

const CloseButton = styled.button`
    display: grid;
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    place-items: center;
    border: none;
    border-radius: 12px;
    background: transparent;
    color: #9a8088;
    cursor: pointer;
    transition: background-color 150ms ${easeOut}, color 150ms ${easeOut}, transform 150ms ${easeOut};

    &:hover {
        background: #342428;
        color: #f4f4ff;
    }

    &:active {
        transform: scale(0.97);
    }
`;

const DialogBody = styled.div`
    font-size: 14px;
    line-height: 1.5;
    color: #d1c0c6;

    p {
        margin: 0;
    }

    .support {
        font-size: 13px;
        color: #b59fa7;
        text-align: center;
        text-underline-offset: 3px;
    }

    .status {
        color: #c3acb5;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
        text-align: center;
    }
`;

const Stage = styled.div<{ $animate: boolean }>`
    margin: -4px;
    overflow: hidden;
    transition: ${props => props.$animate ? `height 280ms ${easeOut}` : "none"};

    @media (prefers-reduced-motion: reduce) {
        transition: none;
    }
`;

const StageInner = styled.div`
    padding: 4px;
`;

const StageContent = styled.div`
    display: flex;
    flex-direction: column;
    gap: 12px;
    animation: optout-stage-in 220ms ${easeOut};

    @keyframes optout-stage-in {
        from {
            opacity: 0;
            transform: translateY(6px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        animation: tos-fade 160ms ${easeOut};
    }
`;

const PrimaryAction = styled.button`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 16px;
    border-radius: 12px;
    border: none;
    background: #fff5f7;
    color: #14080c;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    text-decoration: none;
    transition: background-color 150ms ${easeOut};

    &:hover { background: #e6d6dd; }
    &:disabled { opacity: 0.65; cursor: wait; }
`;

const Command = styled.div`
    display: flex;
    align-items: center;
    background: #342428;
    border-radius: 12px;
    padding: 4px;
    gap: 4px;

    code {
        flex: 1;
        padding-left: 8px;
        color: #fff5f7;
        font-size: 13px;
        overflow-wrap: anywhere;
        user-select: all;
    }

    button {
        display: grid;
        place-items: center;
        flex: none;
        width: 36px;
        height: 36px;
        border: none;
        border-radius: 8px;
        background: #46343b;
        color: #fff5f7;
        cursor: pointer;
    }

    button:hover { background: #604851; }
`;

type Challenge = { code: string; token: string; expiresIn: number; deadline: number };
type Verification = { status: "pending" | "expired" | "failed" } | { status: "completed"; username: string };

function TwitchOptout() {
    const { state: { apiBaseUrl, queryClient }, setShowOptout } = useContext(store);
    const [seconds, setSeconds] = useState(0);
    const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
    const contentRef = useRef<HTMLDivElement>(null);
    const [stageHeight, setStageHeight] = useState<number | undefined>(undefined);
    const [animateHeight, setAnimateHeight] = useState(false);

    useLayoutEffect(() => {
        const node = contentRef.current;
        if (!node) return;
        const measure = () => {
            const next = node.getBoundingClientRect().height;
            setStageHeight(prev => {
                if (prev !== undefined && Math.abs(prev - next) > 0.5) {
                    setAnimateHeight(true);
                }
                return next;
            });
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
    }, []);
    const generate = useMutation(async (): Promise<Challenge> => {
        const response = await fetch(apiBaseUrl + "/optout", { method: "POST" });
        if (!response.ok) throw new Error("Could not generate code");
        const { code, token, expiresIn } = await response.json();
        if (!code || !token || !expiresIn) throw new Error("Invalid code");
        setCopy("idle");
        setSeconds(expiresIn);
        return { code, token, expiresIn, deadline: Date.now() + expiresIn * 1000 };
    });
    const challenge = generate.data;
    const verification = useQuery<Verification>(["optout", challenge?.code], async ({ signal }) => {
        const response = await fetch(apiBaseUrl + "/optout/status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: challenge?.code, token: challenge?.token }),
            signal,
        });
        if (!response.ok) throw new Error("Could not check code");
        return response.json();
    }, {
        enabled: Boolean(challenge),
        cacheTime: 0,
        retry: false,
        refetchInterval: data => data && data.status !== "pending" ? false : 2500,
        refetchIntervalInBackground: true,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        onSuccess: result => {
            if (result.status === "completed") {
                queryClient.invalidateQueries("availableLogs");
                queryClient.invalidateQueries("channels");
                queryClient.removeQueries("log", { inactive: true });
            }
        },
    });
    const result = verification.data;
    const pending = challenge && (!result || result.status === "pending");

    useEffect(() => {
        if (!challenge || !pending) return;
        const update = () => setSeconds(Math.max(0, Math.ceil((challenge.deadline - Date.now()) / 1000)));
        const timer = window.setInterval(update, 1000);
        return () => window.clearInterval(timer);
    }, [challenge, pending]);

    const stage = result?.status === "completed" ? "completed" : pending ? "pending" : "idle";
    const command = "!lotuslogs optout " + challenge?.code;
    const copyCommand = async () => {
        try {
            await navigator.clipboard.writeText(command);
            setCopy("copied");
        } catch {
            setCopy("manual");
        }
    };

    return (
        <Stage style={stageHeight !== undefined ? { height: stageHeight } : undefined} $animate={animateHeight}>
            <StageInner ref={contentRef}>
                <StageContent key={stage}>
                    {result?.status === "completed" ? <>
                        <p role="status"><strong>@{result.username}</strong> has opted out of public logs.</p>
                        <PrimaryAction type="button" onClick={() => setShowOptout(false)}>Done</PrimaryAction>
                    </> : pending ? <>
                        <p>Copy this command and send it in <strong>LotusLabsDev</strong> chat from the Twitch account you want to opt out.</p>
                        <Command>
                            <code>{command}</code>
                            <button type="button" onClick={copyCommand} aria-label={copy === "copied" ? "Copied" : "Copy command"}>
                                {copy === "copied" ? <Check size={17} /> : <Copy size={17} />}
                            </button>
                        </Command>
                        {copy === "manual" && <p role="alert">Select the command above to copy it manually.</p>}
                        <PrimaryAction as="a" href={twitchChat} target="_blank" rel="noopener noreferrer">
                            Open Twitch chat <ExternalLink size={15} />
                        </PrimaryAction>
                        <p className="status">
                            {verification.isError ? "Connection lost. Retrying..." : seconds === 0 ? "Checking verification..." :
                                `Waiting for verification - ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} left`}
                        </p>
                        <a className="support" href="https://lotuslabs.dev/discord" target="_blank" rel="noopener noreferrer">Get help on Discord</a>
                    </> : <>
                        <p>Hide your channel and all your messages from public logs. Verify your account in LotusLabsDev Twitch chat.</p>
                        {result?.status === "expired" && <p role="status">Your code expired. Generate a new one to try again.</p>}
                        {(generate.isError || result?.status === "failed") && <p role="alert">Verification failed. Please try again.</p>}
                        <PrimaryAction type="button" disabled={generate.isLoading} onClick={() => generate.mutate()}>
                            {generate.isLoading ? "Generating..." : "Generate code"}
                        </PrimaryAction>
                        <a className="support" href="https://lotuslabs.dev/discord" target="_blank" rel="noopener noreferrer">Get help on Discord</a>
                    </>}
                </StageContent>
            </StageInner>
        </Stage>
    );
}

export function OptoutPanel() {
    const { state, setShowOptout } = useContext(store);
    const open = state.showOptout;

    useEffect(() => {
        if (!open) return;

        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") setShowOptout(false);
        }

        window.addEventListener("keydown", onKey);
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = "";
        };
    }, [open, setShowOptout]);

    if (!open) return null;

    return (
        <Overlay onClick={() => setShowOptout(false)}>
            <Dialog
                role="dialog"
                aria-modal="true"
                aria-labelledby="optout-title"
                onClick={event => event.stopPropagation()}
            >
                <DialogHeader>
                    <DialogTitle id="optout-title">Opt out of public logs</DialogTitle>
                    <CloseButton type="button" aria-label="Close" onClick={() => setShowOptout(false)}>
                        <X size={18} />
                    </CloseButton>
                </DialogHeader>
                <DialogBody>
                    <TwitchOptout />
                </DialogBody>
            </Dialog>
        </Overlay>
    );
}
