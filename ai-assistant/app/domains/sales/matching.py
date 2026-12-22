import re


def extract_product_name(message: str) -> str | None:
    pattern = (
        r"(?:المنتجات|منتجات|المنتج|منتج)\s+(.+?)"
        r"(?=\s+(?:من|إلى|الى|حتى)\s+(?:شهر|تاريخ)"
        r"|\s+بين\s+(?:شهري|شهرين|شهر|تاريخ)"
        r"|\s+(?:لشهر|في\s+شهر|شهر|خلال|لسنة|في\s+سنة|سنة)\b"
        r"|[،,]|$)"
    )
    match = re.search(pattern, message, re.IGNORECASE)
    return match.group(1).strip() if match else None
