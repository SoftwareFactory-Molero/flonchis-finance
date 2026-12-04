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


def _parse_csv_content(content: str) -> list:
    """Parsea contenido CSV y devuelve lista de Movement objects."""
    movements = []
    
    if not content.strip():
        return []
    
    # Detect delimiter from first line
    first_line = content.strip().split('\n')[0]
    delimiter = _detect_delimiter(first_line)
    
    reader = csv.DictReader(io.StringIO(content), delimiter=delimiter)
    
    # Normalize column names (lowercase, strip)
    if reader.fieldnames:
        reader.fieldnames = [fn.strip().lower() for fn in reader.fieldnames]
    
    for row in reader:
        try:
            # Normalize keys (strip whitespace)
            row = {k.strip().lower(): (v.strip() if v else '') for k, v in row.items() if k is not None}
            
            # Extract date - try common column names
            date_str = row.get('fecha', row.get('fecha operacion', row.get('date', '')))
            if not date_str:
                continue
            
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
                continue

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
                continue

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
            movements.append(movement)
        except (ValueError, KeyError, TypeError):
            continue
    return movements


def _compute_hash(date: str, description: str, amount: float) -> str:
    import hashlib
    raw = f"{date}|{description}|{abs(amount)}"
    return hashlib.sha256(raw.encode()).hexdigest()
