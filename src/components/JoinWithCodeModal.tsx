import { useState, useEffect } from "react";
import { useEvents } from "../state/eventsStore";
import { AppButton } from "./AppButton";
import { AppInput } from "./AppInput";
import { Sheet } from "./ui/Sheet";

const CODE_LENGTH = 6;

export interface JoinWithCodeModalProps {
  visible: boolean;
  onClose: () => void;
  onJoined?: (eventId: string, eventType?: string, inviteCode?: string) => void;
}

export function JoinWithCodeModal({ visible, onClose, onJoined }: JoinWithCodeModalProps) {
  const { fetchEventByInviteCode } = useEvents();
  const [inviteCode, setInviteCode] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [joiningWithCode, setJoiningWithCode] = useState(false);

  useEffect(() => {
    if (!visible) {
      setInviteCode("");
      setInviteError("");
    }
  }, [visible]);

  const handleJoin = async () => {
    if (inviteCode.length !== CODE_LENGTH) return;
    setJoiningWithCode(true);
    setInviteError("");
    try {
      const result = await fetchEventByInviteCode(inviteCode);
      if (result.kind === "ok") {
        const { event } = result;
        if (event.status === "cancelled") {
          setInviteError("This event was cancelled by the host.");
          return;
        }
        const eventMs = new Date(event.dateTime).getTime();
        if (!Number.isNaN(eventMs) && eventMs < Date.now()) {
          setInviteError("This event has already happened.");
          return;
        }
        onClose();
        onJoined?.(event.id, event.eventType, inviteCode.trim().toUpperCase());
        return;
      }
      if (result.kind === "invalid_code") {
        setInviteError("No event has this code. Check it with the host.");
        return;
      }
      if (result.kind === "network") {
        setInviteError("Check your connection and try again.");
        return;
      }
      setInviteError("Something went wrong. Please try again.");
    } finally {
      setJoiningWithCode(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Join with a code"
      text="The host has a code with six letters and numbers."
      footer={
        <AppButton
          title={joiningWithCode ? "Looking it up" : "Find the event"}
          onPress={handleJoin}
          disabled={inviteCode.length !== CODE_LENGTH}
          loading={joiningWithCode}
          size="lg"
          fullWidth
        />
      }
    >
      <AppInput
        accessibilityLabel="Invite code"
        placeholder="ABC123"
        value={inviteCode}
        onChangeText={(text) => {
          setInviteCode(text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH));
          setInviteError("");
        }}
        onSubmitEditing={handleJoin}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        autoFocus
        maxLength={CODE_LENGTH}
        editable={!joiningWithCode}
        error={inviteError}
        style={{ height: 68, fontSize: 30, fontWeight: "800", letterSpacing: 8, textAlign: "center" }}
      />
    </Sheet>
  );
}
