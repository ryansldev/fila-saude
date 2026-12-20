"use client";

import { Button } from "@fila-saude/ui/components/button";
import { Calendar } from "@fila-saude/ui/components/calendar";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@fila-saude/ui/components/combobox";
import { Popover, PopoverContent, PopoverTrigger } from "@fila-saude/ui/components/popover";
import { Toaster } from "@fila-saude/ui/components/sonner";
import { ToggleGroup, ToggleGroupItem } from "@fila-saude/ui/components/toggle-group";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const UNITS = ["UBS Centro", "UBS Jardim das Flores", "Policlínica Norte", "UBS Vila Nova"];

/** O seletor de período (segmentado): a mesma cara das abas, mas filtra a visão em vez de trocar de assunto. */
export function Segmented() {
  return (
    <ToggleGroup variant="segmented" defaultValue={["hoje"]} aria-label="Período">
      <ToggleGroupItem value="hoje">Hoje</ToggleGroupItem>
      <ToggleGroupItem value="7d">7 dias</ToggleGroupItem>
      <ToggleGroupItem value="30d">30 dias</ToggleGroupItem>
    </ToggleGroup>
  );
}

/** O seletor de unidade: lista com busca. */
export function UnitSelect({ className = "w-56" }: { className?: string }) {
  return (
    <Combobox items={UNITS} defaultValue={UNITS[0]}>
      <ComboboxInput placeholder="Escolha a unidade" aria-label="Unidade" className={className} />
      <ComboboxContent>
        <ComboboxEmpty>Nenhuma unidade com esse nome.</ComboboxEmpty>
        <ComboboxList>
          {(unit: string) => (
            <ComboboxItem key={unit} value={unit}>
              {unit}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/** Seletor de data: botão secundário que abre o calendário. */
export function DatePicker() {
  const [date, setDate] = useState<Date | undefined>(new Date(2027, 0, 18));
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="secondary" icon={CalendarIcon} className="w-48 justify-start" />}>
        {date ? date.toLocaleDateString("pt-BR") : "Escolha a data"}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={date} onSelect={setDate} defaultMonth={date} />
      </PopoverContent>
    </Popover>
  );
}

/** Mostra um aviso rápido no canto da tela. */
export function ToastDemo() {
  return (
    <>
      <Button variant="secondary" onClick={() => toast.success("Fila salva")}>
        Mostrar aviso rápido
      </Button>
      <Toaster position="bottom-right" />
    </>
  );
}
