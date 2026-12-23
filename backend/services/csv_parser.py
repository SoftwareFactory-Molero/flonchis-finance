"""Parser de CSV bancario."""

import csv
import io
from datetime import datetime


class Movement:
    """Movimiento bancario simple."""
    __slots__ = ("date", "value_date", "description", "extra", "amount", "balance", "category", "hash")

    def __init__(self, date: str, value_date: str | None, description: str,
                 extra: str, amount: float, balance: float | None):
        self.date = date
        self.value_date = value_date
        self.description = description
        self.extra = extra
        self.amount = amount
        self.balance = balance
        self.category: str | None = None
        self.hash: str = ""


def parse_csv_file(filepath: str) -> list:
    """Parsea un CSV bancario y devuelve lista de Movement objects."""
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()
    return _parse_csv_content(content)


def parse_csv_string(content: str) -> list:
    """Parsea contenido CSV en texto y devuelve lista de Movement objects."""
    return _parse_csv_content(content)


def _detect_delimiter(line: str) -> str:
    """Detecta el delimitador más común."""
    for delim in [';', ',', '\t', '|']:
        if delim in line:
            return delim
    return ','


def _parse_amount_str(amount_str: str) -> float | None:
    """Parse amount string handling thousands/decimal separators and negative indicators."""
    if not amount_str or amount_str in ('-', '0', '0.00', '0,00'):
        return None
    
    # Clean: remove €, spaces
    amount_str = amount_str.replace('€', '').replace('€', '').strip().replace(' ', '')
    if not amount_str:
        return None
    
    # Handle negative indicators FIRST
    is_negative = False
    if amount_str.startswith('(') and amount_str.endswith(')'):
        is_negative = True
        amount_str = amount_str[1:-1]
    elif amount_str.endswith('-'):
        is_negative = True
        amount_str = amount_str[:-1]
    elif amount_str.startswith('-'):
        is_negative = True
        amount_str = amount_str[1:]
    
    if not amount_str:
        return None
    
    # Handle thousands/decimal separators
    dot_positions = [i for i, c in enumerate(amount_str) if c == '.']
    comma_positions = [i for i, c in enumerate(amount_str) if c == ',']
    
    if dot_positions and comma_positions:
        if comma_positions[-1] > dot_positions[-1]:
            # European: 1.500,00
            amount_str = amount_str.replace('.', '').replace(',', '.')
        else:
            # US: 1,500.00
            amount_str = amount_str.replace(',', '')
    elif comma_positions:
        last_comma = comma_positions[-1]
        after_comma = amount_str[last_comma + 1:]
        if len(after_comma) == 3 and after_comma.isdigit():
            amount_str = amount_str.replace(',', '')
        else:
            amount_str = amount_str.replace(',', '.')
    elif dot_positions:
        if len(dot_positions) > 1:
            amount_str = amount_str.replace('.', '')
    
    try:
        val = float(amount_str)
        return -val if is_negative else val
    except ValueError:
        return None


def _looks_like_date(line: str, delimiter: str) -> bool:
    """Comprueba si una línea empieza con fecha (no es cabecera)."""
    first_field = line.split(delimiter)[0].strip() if delimiter in line else line.strip()
    for fmt in ('%d/%m/%Y', '%Y-%m-%d', '%d/%m/%y', '%m/%d/%Y', '%d-%m-%Y'):
        try:
            datetime.strptime(first_field, fmt)
            return True
        except ValueError:
            continue
    return False


def _parse_csv_content(content: str) -> list:
    """Parsea contenido CSV y devuelve lista de Movement objects."""
    movements = []
    
    if not content.strip():
        return []
    
    lines = content.strip().split('\n')
    first_line = lines[0]
    
    # Detect delimiter from first line
    delimiter = _detect_delimiter(first_line)
    
    # Detect if first line is a header or data
    has_header = not _looks_like_date(first_line, delimiter)
    
    if has_header:
        # Leemos con csv.reader para poder tolerar columnas extra delante de
        # Importe/Saldo (algunos bancos añaden una referencia). Si la fila
        # tiene más campos que la cabecera y los dos últimos son importes,
        # los tratamos como Importe/Saldo y lo que vaya en medio a "Mas datos".
        reader = csv.reader(io.StringIO(content), delimiter=delimiter)
        try:
            header = next(reader)
        except StopIteration:
            return []
        header = [h.strip().lower().lstrip("\ufeff") for h in header]
        if not header:
            return []

        for row in reader:
            if not row or all(not cell.strip() for cell in row):
                continue
            row = [cell.strip() for cell in row]
            while row and row[-1] == "":
                row.pop()

            if len(row) > len(header) and len(header) >= 2 \
                    and _parse_amount_str(row[-2]) is not None \
                    and _parse_amount_str(row[-1]) is not None:
                mapped = {header[i]: row[i] for i in range(len(header) - 2)}
                extra = "; ".join(row[len(header) - 2:-2]).strip()
                if "mas datos" in mapped:
                    base = mapped.get("mas datos", "")
                    mapped["mas datos"] = f"{base};{extra}".strip("; ")
                mapped["importe"] = row[-2]
                mapped["saldo"] = row[-1]
            else:
                mapped = {
                    header[i]: (row[i] if i < len(row) else "")
                    for i in range(len(header))
                }

            movement = _parse_row(mapped, delimiter)
            if movement is not None:
                movements.append(movement)
    else:
        # No header: parse positional columns
        # Expected order: fecha, fecha valor, movimiento, mas datos, importe, saldo
        reader = csv.reader(io.StringIO(content), delimiter=delimiter)
        for row in reader:
            if len(row) < 3:  # Need at least date, description, amount
                continue
            # Build a dict from positional columns
            d = {}
            if len(row) > 0: d['fecha'] = row[0]
            if len(row) > 1: d['fecha valor'] = row[1]
            if len(row) > 2: d['movimiento'] = row[2]
            if len(row) > 3: d['mas datos'] = row[3]
            if len(row) > 4: d['importe'] = row[4]
            if len(row) > 5: d['saldo'] = row[5]
            # Handle extra columns (like reference numbers in column 4)
            # Some banks put reference in column 4 and extra in column 5
            if len(row) > 5 and not row[5].replace('.','').replace(',','').replace('-','').replace('€','').replace(' ','').isdigit():
                # If balance column doesn't look like a number, shift
                d['mas datos'] = row[4]
                d['importe'] = row[5]
                if len(row) > 6:
                    d['saldo'] = row[6]
            elif len(row) > 5:
                d['saldo'] = row[5]
            
            movements.append(_parse_row(d, delimiter))
    
    return [m for m in movements if m is not None]


def _parse_row(row: dict, delimiter: str) -> Movement | None:
    """Parsea un diccionario de fila en un Movement."""
    try:
        # Normalize keys (strip whitespace)
        row = {k.strip().lower(): (v.strip() if v else '') for k, v in row.items() if k is not None}
        
        # Extract date - try common column names
        date_str = row.get('fecha', row.get('fecha operacion', row.get('date', '')))
        if not date_str:
            return None
        
        # Parse date - try multiple formats
        date_normalized = None
        for fmt in ('%d/%m/%Y', '%Y-%m-%d', '%d/%m/%y', '%m/%d/%Y'):
            try:
                date_val = datetime.strptime(date_str, fmt)
                date_normalized = date_val.strftime('%Y-%m-%d')
                break
            except ValueError:
                continue
        
        if not date_normalized:
            return None

        # Extract value date
        value_date_str = row.get('fecha valor', row.get('date value', ''))
        value_date = None
        if value_date_str:
            for fmt in ('%d/%m/%Y', '%Y-%m-%d', '%d/%m/%y'):
                try:
                    value_date = datetime.strptime(value_date_str, fmt).strftime('%Y-%m-%d')
                    break
                except ValueError:
                    continue

        # Extract amount
        amount_str = row.get('importe', row.get('amount', row.get('import', row.get('importe/nombre', ''))))
        
        # If no amount found, try to find a numeric column
        if not amount_str:
            for col in ['debit', 'cargo', 'debe', 'd', 'debito']:
                if row.get(col, ''):
                    amount_str = row[col]
                    break
        
        amount = _parse_amount_str(amount_str)
        if amount is None:
            return None

        # Extract balance
        balance_str = row.get('saldo', row.get('balance', ''))
        balance = _parse_amount_str(balance_str)

        # Extract description
        description = row.get('movimiento', row.get('descripcion', row.get('description', row.get('concepto', row.get('detalle', '')))))
        if not description:
            description = 'Sin descripción'

        # Extract extra info
        extra = row.get('mas datos', row.get('extra', row.get('referencia', row.get('notas', ''))))

        movement = Movement(
            date=date_normalized,
            value_date=value_date,
            description=description,
            extra=extra,
            amount=amount,
            balance=balance,
        )
        movement.hash = _compute_hash(movement.date, movement.description, movement.amount)
        return movement
    except (ValueError, KeyError, TypeError):
        return None


def _compute_hash(date: str, description: str, amount: float) -> str:
    import hashlib
    raw = f"{date}|{description}|{abs(amount)}"
    return hashlib.sha256(raw.encode()).hexdigest()
