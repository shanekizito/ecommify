import os
import re
from pathlib import Path

# Base directory
BASE_DIR = r"c:\Users\admin\Desktop\ecommerce\backend\src"

# Mappings from alias to relative path from each directory level
ALIAS_MAPPINGS = {
    '@domain/': '../../domain/',
    '@application/': '../application/',
    '@infrastructure/': '../../infrastructure/',
    '@shared/': '../../shared/',
}

def calculate_relative_path(from_file, to_alias):
    """Calculate the correct relative path based on file location"""
    from_path = Path(from_file).parent
    base_path = Path(BASE_DIR)
    
    # Calculate relative depth
    try:
        rel_parts = from_path.relative_to(base_path).parts
        depth = len(rel_parts)
    except ValueError:
        # File is not in src directory
        return None
    
    # Build the relative path prefix
    if '@domain/' in to_alias:
        prefix = '../' * depth + 'domain/'
        return to_alias.replace('@domain/', prefix)
    elif '@application/' in to_alias:
        prefix = '../' * depth + 'application/'
        return to_alias.replace('@application/', prefix)
    elif '@infrastructure/' in to_alias:
        prefix = '../' * depth + 'infrastructure/'
        return to_alias.replace('@infrastructure/', prefix)
    elif '@shared/' in to_alias:
        prefix = '../' * depth + 'shared/'
        return to_alias.replace('@shared/', prefix)
    
    return to_alias

def fix_imports_in_file(filepath):
    """Fix all @ imports in a single file"""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    original_content = content
    
    # Find all import statements with @ aliases
    import_pattern = r"from ['\"](@[^'\"]+)['\"]"
    
    def replace_import(match):
        alias_path = match.group(1)
        relative_path = calculate_relative_path(filepath, alias_path)
        if relative_path:
            return f"from '{relative_path}'"
        return match.group(0)
    
    content = re.sub(import_pattern, replace_import, content)
    
    # Only write if changes were made
    if content != original_content:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        return True
    return False

def main():
    """Fix all TypeScript files in the backend"""
    fixed_count = 0
    
    for root, dirs, files in os.walk(BASE_DIR):
        for file in files:
            if file.endswith('.ts'):
                filepath = os.path.join(root, file)
                if fix_imports_in_file(filepath):
                    fixed_count += 1
                    print(f"Fixed: {filepath}")
    
    print(f"\n✅ Fixed {fixed_count} files")

if __name__ == '__main__':
    main()
