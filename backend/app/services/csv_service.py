import io
import csv
from typing import List

def csv_text(value):
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


def generate_expenses_csv(expenses: List[dict]) -> io.StringIO:
    """
    Takes a list of expense dicts and generates an in-memory CSV file.
    Returns an io.StringIO buffer containing the compiled CSV data.
    """
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write Header
    writer.writerow([
        "Expense ID", 
        "Date", 
        "Merchant", 
        "Amount", 
        "Category", 
        "Payment Method", 
        "Description", 
        "Created At"
    ])
    
    # Write Data
    for expense in expenses:
        writer.writerow([
            expense.get("id", ""),
            expense.get("expense_date", ""),
            csv_text(expense.get("merchant", "")),
            expense.get("amount", 0.0),
            csv_text(expense.get("category", "")),
            csv_text(expense.get("payment_method", "")),
            csv_text(expense.get("description", "")),
            expense.get("created_at", "")
        ])
        
    output.seek(0)
    return output
