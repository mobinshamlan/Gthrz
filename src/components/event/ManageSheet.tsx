import { useState } from "react";
import { router } from "expo-router";
import type { EventDetails } from "../../hooks/useEventDetails";
import { AppButton } from "../AppButton";
import { AppInput } from "../AppInput";
import { Sheet } from "../ui/Sheet";

/** The host's tools. Calling an event off asks for a reason, which guests see. */
export function ManageSheet({ event, visible, onClose }: { event: EventDetails; visible: boolean; onClose: () => void }) {
  const [callingOff, setCallingOff] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const close = () => {
    setCallingOff(false);
    onClose();
  };

  if (callingOff) {
    return (
      <Sheet
        visible={visible}
        onClose={close}
        title="Cancel this event?"
        text="Guests will see it as cancelled. This can't be undone."
        footer={
          <>
            <AppButton
              title="Cancel the event"
              variant="danger"
              loading={saving}
              fullWidth
              onPress={async () => {
                setSaving(true);
                const saved = await event.callOff(reason);
                setSaving(false);
                if (saved) close();
              }}
            />
            <AppButton title="Keep the event" variant="secondary" fullWidth onPress={close} />
          </>
        }
      >
        <AppInput label="Tell your guests why (optional)" placeholder="We're moving it to next month" value={reason} onChangeText={setReason} multiline />
      </Sheet>
    );
  }

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title="Your event"
      footer={
        <>
          <AppButton
            title="Edit details"
            icon="create-outline"
            variant="secondary"
            fullWidth
            onPress={() => {
              close();
              router.push(`/events/edit/${event.id}`);
            }}
          />
          <AppButton title="Cancel the event" variant="danger" fullWidth onPress={() => setCallingOff(true)} />
        </>
      }
    />
  );
}
