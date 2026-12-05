import { useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import Modal from "../common/Modal";
import Button from "../common/Button";
import Input from "../common/Input";
import { FormField, SelectInput } from "../ui/FormControls";
import type { Patient } from "../../data/clinical";
import type { PatientDraft } from "../../context/ClinicalContext";

interface PatientDialogProps {
  open: boolean;
  /** Patient being edited, or null when adding. */
  patient: Patient | null;
  onClose: () => void;
  onSave: (draft: PatientDraft) => void;
}

/** Adds or edits a patient. Every field is typed by the clinician and stored by the API. */
export default function PatientDialog({ open, patient, onClose, onSave }: PatientDialogProps) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [sex, setSex] = useState<"Female" | "Male" | "">("");
  const [condition, setCondition] = useState("");
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    if (!open) return;
    setName(patient?.name ?? "");
    setDateOfBirth(patient?.dateOfBirth ?? "");
    setSex(patient?.sex ?? "");
    setCondition(patient?.condition ?? "");
    setError(undefined);
  }, [open, patient]);

  const submit = () => {
    if (!name.trim()) {
      setError(t("Enter the patient name."));
      return;
    }
    const value = dateOfBirth.trim();
    if (value) {
      const parsed = new Date(`${value}T00:00:00`);
      if (Number.isNaN(parsed.getTime()) || parsed > new Date()) {
        setError(t("Enter a date of birth in the past, or leave it empty."));
        return;
      }
    }
    onSave({ name: name.trim(), dateOfBirth: value || null, sex: sex === "" ? null : sex, condition: condition.trim() });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={patient ? t("Edit patient") : t("Add patient")}>
      <div className="space-y-3">
        <Input
          id="patient-name"
          label={t("Full name")}
          value={name}
          onChange={(event) => { setName(event.target.value); setError(undefined); }}
          placeholder={t("Patient name")}
          required
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            id="patient-dob"
            label={t("Date of birth")}
            type="date"
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            placeholder={t("Optional")}
          />
          <FormField id="patient-sex" label={t("Sex")}>
            <SelectInput id="patient-sex" value={sex} onChange={(event) => setSex(event.target.value as "Female" | "Male" | "")}>
              <option value="">{t("Not specified")}</option>
              <option value="Female">{t("Female")}</option>
              <option value="Male">{t("Male")}</option>
            </SelectInput>
          </FormField>
        </div>
        <Input
          id="patient-condition"
          label={t("Condition or programme")}
          value={condition}
          onChange={(event) => setCondition(event.target.value)}
          placeholder={t("Optional")}
        />
        {error && <p role="alert" className="text-[12.5px] text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>{t("Cancel")}</Button>
          <Button onClick={submit}>{patient ? t("Save changes") : t("Add patient")}</Button>
        </div>
      </div>
    </Modal>
  );
}
