#!/bin/bash

# Lambda function packaging script for TodoAPI
# This script creates deployment packages for all Lambda functions

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"
FUNCTIONS_DIR="$SCRIPT_DIR/functions"

echo "🚀 Starting Lambda function packaging..."
echo "Script directory: $SCRIPT_DIR"
echo "Build directory: $BUILD_DIR"
echo "Functions directory: $FUNCTIONS_DIR"

# Clean and create build directory
if [ -d "$BUILD_DIR" ]; then
    echo "🧹 Cleaning existing build directory..."
    rm -rf "$BUILD_DIR"
fi

mkdir -p "$BUILD_DIR"

# Function list
FUNCTIONS=("create" "get" "list" "update" "delete" "batch")

# Check if functions directory exists
if [ ! -d "$FUNCTIONS_DIR" ]; then
    echo "❌ Functions directory not found: $FUNCTIONS_DIR"
    exit 1
fi

# Check if package.json exists
if [ ! -f "$SCRIPT_DIR/package.json" ]; then
    echo "❌ package.json not found in $SCRIPT_DIR"
    exit 1
fi

echo "📦 Packaging Lambda functions..."

for FUNCTION in "${FUNCTIONS[@]}"; do
    echo ""
    echo "📝 Processing function: $FUNCTION"
    
    FUNCTION_DIR="$FUNCTIONS_DIR/$FUNCTION"
    FUNCTION_BUILD_DIR="$BUILD_DIR/$FUNCTION"
    
    # Check if function directory exists
    if [ ! -d "$FUNCTION_DIR" ]; then
        echo "⚠️  Function directory not found: $FUNCTION_DIR"
        continue
    fi
    
    # Check if index.js exists
    if [ ! -f "$FUNCTION_DIR/index.js" ]; then
        echo "⚠️  index.js not found for function: $FUNCTION"
        continue
    fi
    
    # Create function build directory
    mkdir -p "$FUNCTION_BUILD_DIR"
    
    # Copy function code
    echo "   📄 Copying function code..."
    cp "$FUNCTION_DIR/index.js" "$FUNCTION_BUILD_DIR/"
    
    # Copy package.json and package-lock.json
    echo "   📋 Copying package files..."
    cp "$SCRIPT_DIR/package.json" "$FUNCTION_BUILD_DIR/"
    if [ -f "$SCRIPT_DIR/package-lock.json" ]; then
        cp "$SCRIPT_DIR/package-lock.json" "$FUNCTION_BUILD_DIR/"
    fi
    
    # Install production dependencies
    echo "   📥 Installing production dependencies..."
    cd "$FUNCTION_BUILD_DIR"
    
    # Use npm ci if package-lock.json exists, otherwise npm install
    if [ -f "package-lock.json" ]; then
        npm ci --only=production --ignore-scripts --silent
    else
        npm install --only=production --ignore-scripts --silent
    fi
    
    # Remove unnecessary files
    echo "   🧹 Cleaning up unnecessary files..."
    
    # Remove package files (not needed in Lambda runtime)
    rm -f package.json package-lock.json
    
    # Remove common unnecessary files and directories
    find . -name "*.md" -type f -delete
    find . -name "*.txt" -type f -delete
    find . -name ".git*" -type f -delete
    find . -name "test*" -type d -exec rm -rf {} + 2>/dev/null || true
    find . -name "tests*" -type d -exec rm -rf {} + 2>/dev/null || true
    find . -name "*.test.js" -type f -delete
    find . -name "*.spec.js" -type f -delete
    find . -name "coverage" -type d -exec rm -rf {} + 2>/dev/null || true
    find . -name ".nyc_output" -type d -exec rm -rf {} + 2>/dev/null || true
    
    # Create ZIP file
    echo "   📦 Creating ZIP package..."
    ZIP_FILE="$BUILD_DIR/${FUNCTION}.zip"
    
    # Create ZIP with appropriate permissions
    zip -r "$ZIP_FILE" . -x "*.DS_Store" "*.git*" > /dev/null
    
    cd "$SCRIPT_DIR"
    
    # Get file size
    if command -v stat >/dev/null 2>&1; then
        if [[ "$OSTYPE" == "darwin"* ]]; then
            # macOS
            SIZE=$(stat -f%z "$ZIP_FILE")
        else
            # Linux
            SIZE=$(stat -c%s "$ZIP_FILE")
        fi
        
        # Convert bytes to human readable format
        if [ $SIZE -gt 1048576 ]; then
            SIZE_HUMAN=$(echo "scale=1; $SIZE/1048576" | bc -l 2>/dev/null || echo "$((SIZE/1048576))")MB
        elif [ $SIZE -gt 1024 ]; then
            SIZE_HUMAN=$(echo "scale=1; $SIZE/1024" | bc -l 2>/dev/null || echo "$((SIZE/1024))")KB
        else
            SIZE_HUMAN="${SIZE}B"
        fi
    else
        SIZE_HUMAN="unknown"
    fi
    
    echo "   ✅ Created $FUNCTION.zip ($SIZE_HUMAN)"
    
    # Validate ZIP file
    if ! zip -T "$ZIP_FILE" >/dev/null 2>&1; then
        echo "   ❌ ZIP file validation failed for $FUNCTION.zip"
        exit 1
    fi
done

echo ""
echo "🎉 Lambda function packaging completed!"
echo ""
echo "📊 Summary:"
echo "   Build directory: $BUILD_DIR"

# List all created ZIP files
if ls "$BUILD_DIR"/*.zip >/dev/null 2>&1; then
    echo "   Created packages:"
    for zip_file in "$BUILD_DIR"/*.zip; do
        if [ -f "$zip_file" ]; then
            filename=$(basename "$zip_file")
            if command -v stat >/dev/null 2>&1; then
                if [[ "$OSTYPE" == "darwin"* ]]; then
                    size=$(stat -f%z "$zip_file")
                else
                    size=$(stat -c%s "$zip_file")
                fi
                
                if [ $size -gt 1048576 ]; then
                    size_human=$(echo "scale=1; $size/1048576" | bc -l 2>/dev/null || echo "$((size/1048576))")MB
                else
                    size_human=$(echo "scale=1; $size/1024" | bc -l 2>/dev/null || echo "$((size/1024))")KB
                fi
            else
                size_human="unknown"
            fi
            echo "     - $filename ($size_human)"
        fi
    done
else
    echo "   ⚠️  No ZIP files created"
fi

echo ""
echo "🚀 Ready for deployment!"

# Optional: Copy to Terraform compute module if it exists
TERRAFORM_COMPUTE_DIR="$SCRIPT_DIR/../terraform/env/dev/todo_04_compute"
if [ -d "$TERRAFORM_COMPUTE_DIR" ]; then
    echo ""
    echo "📂 Copying ZIP files to Terraform compute directory..."
    for FUNCTION in "${FUNCTIONS[@]}"; do
        if [ -f "$BUILD_DIR/$FUNCTION.zip" ]; then
            cp "$BUILD_DIR/$FUNCTION.zip" "$TERRAFORM_COMPUTE_DIR/$FUNCTION.zip"
            echo "   ✅ Copied $FUNCTION.zip"
        fi
    done
    echo "📂 ZIP files copied to Terraform directory"
fi